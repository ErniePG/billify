"""Canonical branches routes module."""

import os

from flask import Blueprint, jsonify, request
from supabase import create_client

from app.middleware.permissions_middleware import token_required

branches_bp = Blueprint('branches', __name__)


class BranchModel:
    """CRUD access for the branches table."""

    def __init__(self):
        self.supabase = self._get_client()

    def _get_client(self):
        url = os.getenv('SUPABASE_URL')
        key = os.getenv('SUPABASE_KEY')
        if not url or not key:
            raise ValueError('SUPABASE_URL and SUPABASE_KEY must be set')
        return create_client(url, key)

    def get_by_company(self, company_id):
        result = (
            self.supabase.table('branches')
            .select('*, companies(legal_name)')
            .eq('company_id', company_id)
            .order('is_main', desc=True)
            .order('name')
            .execute()
        )

        branches = []
        for branch_data in (result.data or []):
            branch = dict(branch_data)
            if branch.get('companies'):
                branch['company_name'] = branch['companies']['legal_name']
                del branch['companies']
            branches.append(branch)

        return branches

    def get_by_id(self, branch_id):
        result = (
            self.supabase.table('branches')
            .select('*, companies(legal_name)')
            .eq('id', branch_id)
            .single()
            .execute()
        )

        if not result.data:
            return None

        branch = dict(result.data)
        if branch.get('companies'):
            branch['company_name'] = branch['companies']['legal_name']
            del branch['companies']
        return branch

    def code_exists(self, company_id, code, exclude_id=None):
        query = (
            self.supabase.table('branches')
            .select('id')
            .eq('company_id', company_id)
            .eq('code', code)
        )
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def ncf_series_exists(self, company_id, ncf_series, exclude_id=None):
        query = (
            self.supabase.table('branches')
            .select('id')
            .eq('company_id', company_id)
            .eq('ncf_series', ncf_series)
        )
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def create(self, data):
        result = self.supabase.table('branches').insert(data).execute()
        return result.data[0] if result.data else None

    def update(self, branch_id, data):
        allowed = ['name', 'code', 'address', 'phone', 'email', 'ncf_series', 'warehouse', 'is_main', 'is_active']
        update_data = {key: value for key, value in data.items() if key in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        result = (
            self.supabase.table('branches')
            .update(update_data)
            .eq('id', branch_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def deactivate(self, branch_id):
        result = (
            self.supabase.table('branches')
            .update({'is_active': False})
            .eq('id', branch_id)
            .execute()
        )
        return bool(result.data)

    def get_stats(self, company_id):
        branches = self.get_by_company(company_id)
        return {
            'total': len(branches),
            'active': sum(1 for branch in branches if branch.get('is_active')),
            'main': sum(1 for branch in branches if branch.get('is_main')),
        }


class BranchController:
    """Business logic for branches."""

    def __init__(self):
        self.model = BranchModel()
        self.supabase = self._get_client()

    def _get_client(self):
        url = os.getenv('SUPABASE_URL')
        key = os.getenv('SUPABASE_KEY')
        return create_client(url, key)

    def _check_company_access(self, user_id, company_id):
        result = (
            self.supabase.table('company_users')
            .select('id')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        return bool(result.data)

    def _check_admin_access(self, user_id, company_id):
        result = (
            self.supabase.table('company_users')
            .select('company_role')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        if not result.data:
            return False
        return result.data[0]['company_role'] in ('owner', 'admin')

    def list_branches(self, user, company_id):
        if not user.get('is_super_admin') and not self._check_company_access(user['id'], company_id):
            raise PermissionError('You do not have access to this company')

        branches = self.model.get_by_company(company_id)
        stats = self.model.get_stats(company_id)
        return branches, stats

    def get_branch(self, user, branch_id):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        if not user.get('is_super_admin') and not self._check_company_access(user['id'], branch['company_id']):
            raise PermissionError('You do not have access to this branch')

        return branch

    def create_branch(self, user, data):
        required = ['company_id', 'name']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        company_id = data['company_id']

        if not user.get('is_super_admin') and not self._check_admin_access(user['id'], company_id):
            raise PermissionError('Only owner or admin can create branches')

        if data.get('code') and self.model.code_exists(company_id, data['code']):
            raise ValueError('Branch code already exists in this company')

        if data.get('ncf_series') and self.model.ncf_series_exists(company_id, data['ncf_series']):
            raise ValueError('NCF series already exists in this company')

        branch_data = {
            'company_id': company_id,
            'name': data['name'],
            'code': data.get('code'),
            'address': data.get('address'),
            'phone': data.get('phone'),
            'email': data.get('email'),
            'ncf_series': data.get('ncf_series'),
            'warehouse': data.get('warehouse'),
            'is_main': data.get('is_main', False),
            'is_active': data.get('is_active', True),
        }

        return self.model.create(branch_data)

    def update_branch(self, user, branch_id, data):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        company_id = branch['company_id']

        if not user.get('is_super_admin') and not self._check_admin_access(user['id'], company_id):
            raise PermissionError('No permission to edit branches')

        if data.get('code') and self.model.code_exists(company_id, data['code'], exclude_id=branch_id):
            raise ValueError('Branch code already exists in this company')

        if data.get('ncf_series') and self.model.ncf_series_exists(company_id, data['ncf_series'], exclude_id=branch_id):
            raise ValueError('NCF series already exists in this company')

        return self.model.update(branch_id, data)

    def delete_branch(self, user, branch_id):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        if branch.get('is_main'):
            raise ValueError('Cannot delete the main branch')

        company_id = branch['company_id']

        if not user.get('is_super_admin') and not self._check_admin_access(user['id'], company_id):
            raise PermissionError('No permission to delete branches')

        self.model.deactivate(branch_id)


@branches_bp.route('/branches', methods=['GET'])
@token_required
def list_branches():
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = BranchController()
        branches, stats = controller.list_branches(request.user, company_id)
        return jsonify({'success': True, 'data': branches, 'stats': stats}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except Exception as error:
        print(f'Error list_branches: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@branches_bp.route('/branches/<int:branch_id>', methods=['GET'])
@token_required
def get_branch(branch_id):
    try:
        controller = BranchController()
        branch = controller.get_branch(request.user, branch_id)
        return jsonify({'success': True, 'data': branch}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f'Error get_branch: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@branches_bp.route('/branches', methods=['POST'])
@token_required
def create_branch():
    try:
        controller = BranchController()
        data = request.get_json()
        branch = controller.create_branch(request.user, data)
        return jsonify({'success': True, 'message': 'Branch created successfully', 'data': branch}), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        print(f'Error create_branch: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@branches_bp.route('/branches/<int:branch_id>', methods=['PUT'])
@token_required
def update_branch(branch_id):
    try:
        controller = BranchController()
        data = request.get_json()
        branch = controller.update_branch(request.user, branch_id, data)
        return jsonify({'success': True, 'message': 'Branch updated successfully', 'data': branch}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        print(f'Error update_branch: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@branches_bp.route('/branches/<int:branch_id>', methods=['DELETE'])
@token_required
def delete_branch(branch_id):
    try:
        controller = BranchController()
        controller.delete_branch(request.user, branch_id)
        return jsonify({'success': True, 'message': 'Branch deactivated successfully'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error delete_branch: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500
