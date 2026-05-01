"""Company routes."""

import uuid

from flask import Blueprint, jsonify, request

from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import empresa_admin_required, token_required
from app.services.AuditService import AuditService
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions
from app.utils.safe_logging import log_exception
from app.utils.validators import EMAIL_VALIDATION_MESSAGE, validate_email as validate_email_address


companies_bp = Blueprint('companies', __name__)


class CompanyModel:
    """Modelo para operaciones CRUD sobre la tabla companies."""

    def __init__(self):
        self.supabase = get_supabase_client()

    def _attach_branch_counts(self, companies):
        if not companies:
            return []

        company_ids = [company['id'] for company in companies]
        branch_result = self.supabase.table('branches')             .select('company_id, is_active')             .in_('company_id', company_ids)             .execute()

        counts = {
            company_id: {'branches_count': 0, 'active_branches_count': 0}
            for company_id in company_ids
        }

        for branch in (branch_result.data or []):
            company_id = branch.get('company_id')
            if company_id not in counts:
                continue

            counts[company_id]['branches_count'] += 1
            if branch.get('is_active'):
                counts[company_id]['active_branches_count'] += 1

        for company in companies:
            branch_stats = counts.get(company['id'], {})
            company['branches_count'] = branch_stats.get('branches_count', 0)
            company['active_branches_count'] = branch_stats.get('active_branches_count', 0)

        return companies

    def get_all_active(self):
        result = self.supabase.table('companies')             .select('*')             .eq('is_active', True)             .order('created_at', desc=True)             .execute()
        return self._attach_branch_counts(result.data or [])

    def get_by_user(self, user_id):
        memberships = self.supabase.table('company_users')             .select('company_id, company_role, is_owner')             .eq('user_id', user_id)             .execute()

        if not memberships.data:
            return []

        company_ids = [membership['company_id'] for membership in memberships.data]
        result = self.supabase.table('companies')             .select('*')             .in_('id', company_ids)             .eq('is_active', True)             .order('created_at', desc=True)             .execute()

        companies = result.data or []
        for company in companies:
            membership = next((item for item in memberships.data if item['company_id'] == company['id']), None)
            if membership:
                company['my_role'] = membership['company_role']
                company['is_owner'] = membership['is_owner']

        return self._attach_branch_counts(companies)

    def get_by_id(self, company_id):
        result = self.supabase.table('companies')             .select('*')             .eq('id', company_id)             .single()             .execute()
        company = result.data
        if not company:
            return None
        return self._attach_branch_counts([company])[0]

    def rnc_exists(self, rnc):
        result = self.supabase.table('companies')             .select('id')             .eq('rnc', rnc)             .execute()
        return bool(result.data)

    def create(self, user_id, data):
        company_id = None

        try:
            result = self.supabase.rpc(
                'create_company_with_owner',
                {
                    'p_user_id': user_id,
                    'p_rnc': data['rnc'],
                    'p_legal_name': data['legal_name'],
                    'p_trade_name': data.get('trade_name', data['legal_name']),
                    'p_address': data.get('address', ''),
                    'p_phone': data.get('phone', ''),
                    'p_email': data.get('email', ''),
                    'p_tax_regime': data['tax_regime'],
                },
            ).execute()

            if not result.data or not result.data[0]['success']:
                raise Exception(result.data[0]['message'] if result.data else 'Error creating company')

            company_id = result.data[0]['company_id']
        except Exception as error:
            if not self._should_fallback_from_rpc(error):
                raise
            company_id = self._create_company_without_rpc(user_id, data)

        logo_url = data.get('logo_url')
        if logo_url:
            self.update(company_id, {'logo_url': logo_url})

        return self.get_by_id(company_id)

    @staticmethod
    def _should_fallback_from_rpc(error):
        message = str(error or '').lower()
        return any(
            token in message
            for token in [
                'create_company_with_owner',
                'function public.create_company_with_owner',
                'could not find the function',
                'does not exist',
                'schema cache',
            ]
        )

    def _create_company_without_rpc(self, user_id, data):
        company_payload = {
            'rnc': data['rnc'],
            'legal_name': data['legal_name'],
            'trade_name': data.get('trade_name') or data['legal_name'],
            'address': data.get('address', ''),
            'phone': data.get('phone', ''),
            'email': data.get('email', ''),
            'tax_regime': data['tax_regime'],
            'is_active': True,
            'created_by': user_id,
        }
        company_result = self.supabase.table('companies').insert(company_payload).execute()
        if not company_result.data:
            raise Exception('Error creating company')

        company_id = company_result.data[0]['id']

        membership_payload = {
            'company_id': company_id,
            'user_id': user_id,
            'company_role': 'owner',
            'is_owner': True,
        }
        self.supabase.table('company_users').insert(membership_payload).execute()

        self.supabase.table('users').update({'company_id': company_id}).eq('id', user_id).execute()

        self._ensure_main_branch(company_id, company_payload)

        return company_id

    def _ensure_main_branch(self, company_id, company_payload):
        existing_branch = self.supabase.table('branches') \
            .select('id') \
            .eq('company_id', company_id) \
            .limit(1) \
            .execute()

        if existing_branch.data:
            return

        branch_payload = {
            'company_id': company_id,
            'name': 'Main Office',
            'code': 'HQ01',
            'address': company_payload.get('address', ''),
            'phone': company_payload.get('phone', ''),
            'email': company_payload.get('email', ''),
            'ncf_series': 'B01',
            'warehouse': True,
            'is_main': True,
            'is_active': True,
        }
        self.supabase.table('branches').insert(branch_payload).execute()

    def update(self, company_id, data):
        allowed = ['legal_name', 'trade_name', 'address', 'phone', 'email', 'logo_url', 'tax_regime']
        update_data = {key: value for key, value in data.items() if key in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        result = self.supabase.table('companies')             .update(update_data)             .eq('id', company_id)             .execute()

        return result.data[0] if result.data else None

    def deactivate(self, company_id):
        result = self.supabase.table('companies')             .update({'is_active': False})             .eq('id', company_id)             .execute()
        return bool(result.data)

    def is_member(self, user_id, company_id):
        result = self.supabase.table('company_users')             .select('id')             .eq('user_id', user_id)             .eq('company_id', company_id)             .execute()
        return bool(result.data)

    def is_owner(self, user_id, company_id):
        result = self.supabase.table('company_users')             .select('is_owner')             .eq('user_id', user_id)             .eq('company_id', company_id)             .execute()
        return bool(result.data) and result.data[0]['is_owner']


class MemberModel:
    """Modelo para gesti?n de miembros de una empresa."""

    def __init__(self):
        self.supabase = get_supabase_client()

    def get_by_company(self, company_id):
        result = self.supabase.table('company_users')             .select('*, users(id, email, first_name, last_name, phone, is_active)')             .eq('company_id', company_id)             .order('is_owner', desc=True)             .execute()
        return result.data or []

    def find_user_by_email(self, email):
        normalized_email = str(email or '').strip()
        result = self.supabase.table('users')             .select('id, email')             .eq('email', normalized_email)             .execute()
        return result.data[0] if result.data else None

    def is_already_member(self, company_id, user_id):
        result = self.supabase.table('company_users')             .select('id')             .eq('company_id', company_id)             .eq('user_id', user_id)             .execute()
        return bool(result.data)

    def add_member(self, company_id, user_id, role):
        result = self.supabase.table('company_users')             .insert({
                'company_id': company_id,
                'user_id': user_id,
                'company_role': role,
                'is_owner': False,
            })             .execute()
        return result.data[0] if result.data else None

    def update_role(self, company_id, user_id, new_role):
        result = self.supabase.table('company_users')             .update({'company_role': new_role})             .eq('company_id', company_id)             .eq('user_id', user_id)             .execute()
        return result.data[0] if result.data else None

    def remove_member(self, company_id, user_id):
        self.supabase.table('company_users')             .delete()             .eq('company_id', company_id)             .eq('user_id', user_id)             .execute()

    def get_member(self, company_id, user_id):
        result = self.supabase.table('company_users')             .select('*')             .eq('company_id', company_id)             .eq('user_id', user_id)             .execute()
        return result.data[0] if result.data else None


class CompanyController:
    """Controlador que orquesta las operaciones del m?dulo de empresas."""

    VALID_ROLES = ['admin', 'contador', 'cajero', 'vendedor', 'empleado']

    def __init__(self):
        self.company_model = CompanyModel()
        self.member_model = MemberModel()
        self.audit_service = AuditService()
        self.permissions = CompanyPermissionService(self.company_model.supabase)

    def _ensure_company_admin(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_company',
            'You do not have permission to manage this company',
        )

    def _ensure_member_management_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_members',
            'You do not have permission to manage members in this company',
        )

    def list_companies(self, user):
        if user.get('is_super_admin'):
            return self.company_model.get_all_active()
        return self.company_model.get_by_user(user['id'])

    def get_company(self, user, company_id):
        if not user.get('is_super_admin') and not self.company_model.is_member(user['id'], company_id):
            raise PermissionError('You do not have access to this company')

        company = self.company_model.get_by_id(company_id)
        if not company:
            raise ValueError('Company not found')
        return company

    def create_company(self, user, data, ip_address='', user_agent=''):
        required = ['rnc', 'legal_name', 'tax_regime']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        rnc_clean = data['rnc'].replace('-', '')
        if not rnc_clean.isdigit() or len(rnc_clean) not in [9, 11]:
            raise ValueError('Invalid RNC (must have 9 or 11 digits)')

        if self.company_model.rnc_exists(data['rnc']):
            raise ValueError('A company with this RNC already exists')

        if data.get('email') and not validate_email_address(data['email']):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

        company = self.company_model.create(user['id'], data)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.CREATE,
            description=f'Company {company["legal_name"]} created',
            company_id=company['id'],
            module='companies',
            record_id=company['id'],
            new_data=company,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return company

    def update_company(self, user, company_id, data, ip_address='', user_agent=''):
        self._ensure_company_admin(user, company_id)
        if data.get('email') and not validate_email_address(data['email']):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)
        previous_company = self.company_model.get_by_id(company_id)
        company = self.company_model.update(company_id, data)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.EDIT,
            description=f'Company {company["legal_name"]} updated',
            company_id=company_id,
            module='companies',
            record_id=company_id,
            previous_data=previous_company,
            new_data=company,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return company

    def delete_company(self, user, company_id, ip_address='', user_agent=''):
        if not user.get('is_super_admin') and not self.company_model.is_owner(user['id'], company_id):
            raise PermissionError('Only the owner can delete a company')

        previous_company = self.company_model.get_by_id(company_id)
        self.company_model.deactivate(company_id)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description=f'Company {previous_company["legal_name"]} deactivated',
            company_id=company_id,
            module='companies',
            record_id=company_id,
            previous_data=previous_company,
            new_data={'is_active': False},
            ip_address=ip_address,
            user_agent=user_agent,
        )

    def list_members(self, user, company_id):
        self._ensure_member_management_access(user, company_id)
        return self.member_model.get_by_company(company_id)

    def add_member(self, user, company_id, email, role, ip_address='', user_agent=''):
        self._ensure_member_management_access(user, company_id)
        if role == 'owner':
            raise PermissionError('Cannot assign owner role')
        if role not in self.VALID_ROLES:
            raise ValueError(f'Invalid role. Valid roles: {", ".join(self.VALID_ROLES)}')

        if not validate_email_address(email):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

        target_user = self.member_model.find_user_by_email(email)
        if not target_user:
            raise ValueError('User not found. They must register first.')

        if self.member_model.is_already_member(company_id, target_user['id']):
            raise ValueError('User is already a member of this company')

        member = self.member_model.add_member(company_id, target_user['id'], role)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description=f'User {email} added to company with role {role}',
            company_id=company_id,
            module='company_members',
            record_id=target_user['id'],
            new_data={'member': member, 'email': email},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return member

    def update_member_role(self, user, company_id, user_id, new_role, ip_address='', user_agent=''):
        self._ensure_member_management_access(user, company_id)
        if new_role == 'owner':
            raise PermissionError('Cannot assign owner role')
        if new_role not in self.VALID_ROLES:
            raise ValueError(f'Invalid role. Valid: {", ".join(self.VALID_ROLES)}')

        member = self.member_model.get_member(company_id, user_id)
        if not member:
            raise ValueError('User is not a member of this company')
        if member['is_owner']:
            raise PermissionError('Cannot change the role of the owner')

        updated_member = self.member_model.update_role(company_id, user_id, new_role)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.EDIT,
            description=f'Company member role updated to {new_role}',
            company_id=company_id,
            module='company_members',
            record_id=user_id,
            previous_data=member,
            new_data=updated_member,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return updated_member

    def remove_member(self, user, company_id, user_id, ip_address='', user_agent=''):
        self._ensure_member_management_access(user, company_id)
        member = self.member_model.get_member(company_id, user_id)
        if not member:
            raise ValueError('User is not a member of this company')
        if member['is_owner']:
            raise PermissionError('Cannot remove the owner')

        self.member_model.remove_member(company_id, user_id)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description='Company member removed',
            company_id=company_id,
            module='company_members',
            record_id=user_id,
            previous_data=member,
            new_data={'removed': True},
            ip_address=ip_address,
            user_agent=user_agent,
        )


@companies_bp.route('/companies', methods=['GET'])
@token_required
def list_companies():
    try:
        controller = CompanyController()
        companies = controller.list_companies(request.user)
        return jsonify({'success': True, 'data': companies}), 200
    except Exception as error:
        log_exception('Error list_companies', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['GET'])
@token_required
def get_company(company_id):
    try:
        controller = CompanyController()
        company = controller.get_company(request.user, company_id)
        return jsonify({'success': True, 'data': company}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        log_exception('Error get_company', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies', methods=['POST'])
@token_required
def create_company():
    try:
        controller = CompanyController()
        data = request.get_json()
        company = controller.create_company(
            request.user,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({
            'success': True,
            'message': 'Company created successfully. You are the owner.',
            'data': company,
        }), 201
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        log_exception('Error create_company', error, include_traceback=True)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/upload-logo', methods=['POST'])
@token_required
def upload_company_logo():
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        file = request.files['file']

        if not file or file.filename == '':
            return jsonify({'success': False, 'error': 'Empty filename'}), 400

        allowed = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        if ext not in allowed:
            return jsonify({'success': False, 'error': f'Extension not allowed. Use: {", ".join(sorted(allowed))}'}), 400

        file_bytes = file.read()
        max_size = 5 * 1024 * 1024
        if not file_bytes:
            return jsonify({'success': False, 'error': 'Empty file'}), 400
        if len(file_bytes) > max_size:
            return jsonify({'success': False, 'error': 'The image must not exceed 5MB'}), 400

        filename = f"{request.user['id']}/{uuid.uuid4().hex}.{ext}"

        model = CompanyModel()
        model.supabase.storage.from_('logos-empresas').upload(
            filename,
            file_bytes,
            {'content-type': file.content_type, 'upsert': 'true'},
        )
        public_url = model.supabase.storage.from_('logos-empresas').get_public_url(filename)

        return jsonify({'success': True, 'data': {'url': public_url}}), 200
    except Exception as error:
        log_exception('Error upload_company_logo', error, include_traceback=True)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['PUT'])
@empresa_admin_required(permission_key='manage_company')
def update_company(company_id):
    try:
        controller = CompanyController()
        data = request.get_json()
        company = controller.update_company(
            request.user,
            company_id,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Company updated successfully', 'data': company}), 200
    except (PermissionError, ValueError) as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        log_exception('Error update_company', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['DELETE'])
@token_required
def delete_company(company_id):
    try:
        controller = CompanyController()
        controller.delete_company(
            request.user,
            company_id,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Company deactivated successfully'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except Exception as error:
        log_exception('Error delete_company', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>/members', methods=['GET'])
@empresa_admin_required(permission_key='manage_members')
def list_members(company_id):
    try:
        controller = CompanyController()
        members = controller.list_members(request.user, company_id)
        return jsonify({'success': True, 'data': members}), 200
    except Exception as error:
        log_exception('Error list_members', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>/members/invite', methods=['POST'])
@empresa_admin_required(permission_key='manage_members')
def invite_member(company_id):
    try:
        data = request.get_json()
        if 'user_email' not in data:
            return jsonify({'success': False, 'error': 'user_email is required'}), 400

        controller = CompanyController()
        member = controller.add_member(
            request.user,
            company_id,
            data['user_email'],
            data.get('company_role', 'empleado'),
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({
            'success': True,
            'message': f'User added with role {data.get("company_role", "empleado")}',
            'data': member,
        }), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already' in str(error) else 404 if 'not found' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        log_exception('Error invite_member', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>/members/<user_id>/role', methods=['PUT'])
@empresa_admin_required(permission_key='manage_members')
def update_member_role(company_id, user_id):
    try:
        data = request.get_json()
        if 'company_role' not in data:
            return jsonify({'success': False, 'error': 'company_role is required'}), 400

        controller = CompanyController()
        member = controller.update_member_role(
            request.user,
            company_id,
            user_id,
            data['company_role'],
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': f'Role updated to {data["company_role"]}', 'data': member}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 400
    except Exception as error:
        log_exception('Error update_member_role', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@companies_bp.route('/companies/<int:company_id>/members/<user_id>', methods=['DELETE'])
@empresa_admin_required(permission_key='manage_members')
def remove_member(company_id, user_id):
    try:
        controller = CompanyController()
        controller.remove_member(
            request.user,
            company_id,
            user_id,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Member removed from company'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        log_exception('Error remove_member', error)
        return jsonify({'success': False, 'error': str(error)}), 500

