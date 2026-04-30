from flask import Blueprint, jsonify, request

from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.services.AuditService import AuditService
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions
from app.utils.invoice_sequences import (
    build_invoice_sequence_snapshot,
    ensure_branch_invoice_sequence,
    sync_branch_invoice_sequence_prefix,
    update_branch_invoice_sequence,
)
from app.utils.validators import EMAIL_VALIDATION_MESSAGE, validate_email as validate_email_address


branches_bp = Blueprint('branches', __name__)


class BranchModel:
    """CRUD access for the branches table."""

    def __init__(self):
        self.supabase = get_supabase_client()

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

    def get_active_sequences(self, branch_ids):
        if not branch_ids:
            return {}

        result = (
            self.supabase.table('invoice_sequences')
            .select('*')
            .in_('branch_id', branch_ids)
            .eq('is_active', True)
            .order('created_at', desc=True)
            .execute()
        )

        sequences = {}
        for sequence in (result.data or []):
            branch_id = sequence.get('branch_id')
            if branch_id not in sequences:
                sequences[branch_id] = sequence
        return sequences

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
        self.supabase = get_supabase_client()
        self.audit_service = AuditService()
        self.permissions = CompanyPermissionService(self.supabase)

    @staticmethod
    def _extract_sequence_payload(data):
        mapping = {
            'sequence_start_number': 'start_number',
            'sequence_end_number': 'end_number',
            'sequence_current_number': 'current_number',
            'sequence_expiry_date': 'expiry_date',
        }
        payload = {}
        for source_key, target_key in mapping.items():
            if source_key in data:
                payload[target_key] = data.get(source_key)
        return payload

    def _attach_sequences(self, branches):
        branch_ids = [branch['id'] for branch in branches if branch.get('id')]
        sequence_map = self.model.get_active_sequences(branch_ids)
        enriched = []
        for branch in branches:
            decorated = dict(branch)
            decorated['invoice_sequence'] = build_invoice_sequence_snapshot(sequence_map.get(branch.get('id')))
            enriched.append(decorated)
        return enriched

    def _decorate_branch(self, branch):
        if not branch:
            return branch
        return self._attach_sequences([branch])[0]

    def list_branches(self, user, company_id):
        self.permissions.ensure_company_access(user, company_id)

        branches = self._attach_sequences(self.model.get_by_company(company_id))
        stats = self.model.get_stats(company_id)
        stats['sequence_alerts'] = sum(
            1 for branch in branches
            if (branch.get('invoice_sequence') or {}).get('alert_level') in {'warning', 'critical', 'exhausted', 'expired'}
        )
        return branches, stats

    def get_branch(self, user, branch_id):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        self.permissions.ensure_company_access(user, branch['company_id'])

        return self._decorate_branch(branch)

    def create_branch(self, user, data, ip_address='', user_agent=''):
        required = ['company_id', 'name']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        company_id = data['company_id']
        sequence_payload = self._extract_sequence_payload(data)

        self.permissions.ensure_permission(
            user,
            company_id,
            'manage_branches',
            'Your role cannot create branches in this company',
        )

        if data.get('code') and self.model.code_exists(company_id, data['code']):
            raise ValueError('Branch code already exists in this company')

        if data.get('ncf_series') and self.model.ncf_series_exists(company_id, data['ncf_series']):
            raise ValueError('NCF series already exists in this company')

        if data.get('email') and not validate_email_address(data['email']):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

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

        branch = self.model.create(branch_data)
        if not branch:
            raise RuntimeError('Error creating branch')

        ensure_branch_invoice_sequence(self.supabase, int(branch['id']), branch)
        update_branch_invoice_sequence(self.supabase, int(branch['id']), branch, sequence_payload)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description=f'Branch {branch["name"]} created',
            company_id=company_id,
            module='branches',
            record_id=branch['id'],
            new_data=branch,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return self._decorate_branch(self.model.get_by_id(branch['id']))

    def update_branch(self, user, branch_id, data, ip_address='', user_agent=''):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        company_id = branch['company_id']
        sequence_payload = self._extract_sequence_payload(data)

        self.permissions.ensure_permission(
            user,
            company_id,
            'manage_branches',
            'Your role cannot edit branches in this company',
        )

        if data.get('code') and self.model.code_exists(company_id, data['code'], exclude_id=branch_id):
            raise ValueError('Branch code already exists in this company')

        if data.get('ncf_series') and self.model.ncf_series_exists(company_id, data['ncf_series'], exclude_id=branch_id):
            raise ValueError('NCF series already exists in this company')

        if data.get('email') and not validate_email_address(data['email']):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

        updated_branch = self.model.update(branch_id, data)
        if not updated_branch:
            raise RuntimeError('Error updating branch')

        synced_branch = self.model.get_by_id(branch_id)
        sync_branch_invoice_sequence_prefix(self.supabase, int(branch_id), synced_branch)
        update_branch_invoice_sequence(self.supabase, int(branch_id), synced_branch, sequence_payload)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.EDIT,
            description=f'Branch {updated_branch["name"]} updated',
            company_id=company_id,
            module='branches',
            record_id=branch_id,
            previous_data=branch,
            new_data=updated_branch,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return self._decorate_branch(self.model.get_by_id(branch_id))

    def delete_branch(self, user, branch_id, ip_address='', user_agent=''):
        branch = self.model.get_by_id(branch_id)
        if not branch:
            raise ValueError('Branch not found')

        if branch.get('is_main'):
            raise ValueError('Cannot delete the main branch')

        company_id = branch['company_id']

        self.permissions.ensure_permission(
            user,
            company_id,
            'manage_branches',
            'Your role cannot delete branches in this company',
        )

        self.model.deactivate(branch_id)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description=f'Branch {branch["name"]} deactivated',
            company_id=company_id,
            module='branches',
            record_id=branch_id,
            previous_data=branch,
            new_data={'is_active': False},
            ip_address=ip_address,
            user_agent=user_agent,
        )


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
        branch = controller.create_branch(
            request.user,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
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
        branch = controller.update_branch(
            request.user,
            branch_id,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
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
        controller.delete_branch(
            request.user,
            branch_id,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Branch deactivated successfully'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        print(f'Error delete_branch: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500
