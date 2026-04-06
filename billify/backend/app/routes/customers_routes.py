"""Official customers routes module."""

import re
import uuid

from flask import Blueprint, jsonify, request

from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.utils.constants import CompanyRoles

customers_bp = Blueprint('customers', __name__)


class CustomerModel:
    """CRUD access for the customers table."""

    def __init__(self):
        self.supabase = get_supabase_client()

    def get_by_company(self, company_id, search=None, customer_type=None):
        query = (
            self.supabase.table('customers')
            .select('*')
            .eq('company_id', company_id)
            .eq('is_active', True)
        )

        if search:
            query = query.or_(f'name.ilike.%{search}%,id_number.ilike.%{search}%')

        if customer_type:
            query = query.eq('customer_type', customer_type)

        result = query.order('name').execute()
        return result.data or []

    def get_by_id(self, customer_id):
        result = (
            self.supabase.table('customers')
            .select('*')
            .eq('id', customer_id)
            .single()
            .execute()
        )
        return result.data

    def id_number_exists(self, company_id, id_number, exclude_id=None):
        query = (
            self.supabase.table('customers')
            .select('id')
            .eq('company_id', company_id)
            .eq('id_number', id_number)
        )
        if exclude_id:
            query = query.neq('id', exclude_id)
        result = query.execute()
        return bool(result.data)

    def create(self, data):
        result = self.supabase.table('customers').insert(data).execute()
        return result.data[0] if result.data else None

    def update(self, customer_id, data):
        allowed = [
            'id_type',
            'id_number',
            'customer_type',
            'name',
            'trade_name',
            'email',
            'phone',
            'celular',
            'address',
            'city',
            'province',
            'zip_code',
            'country',
            'has_tax',
            'credit_limit',
            'credit_days',
            'notes',
            'is_active',
            'avatar_url',
        ]
        update_data = {key: value for key, value in data.items() if key in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        result = (
            self.supabase.table('customers')
            .update(update_data)
            .eq('id', customer_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def deactivate(self, customer_id):
        result = (
            self.supabase.table('customers')
            .update({'is_active': False})
            .eq('id', customer_id)
            .execute()
        )
        return bool(result.data)

    def get_stats(self, company_id):
        result = (
            self.supabase.table('customers')
            .select('id, customer_type')
            .eq('company_id', company_id)
            .eq('is_active', True)
            .execute()
        )

        data = result.data or []
        total = len(data)
        individuals = sum(1 for customer in data if customer.get('customer_type') == 'persona')
        companies = total - individuals

        return {'total': total, 'individuals': individuals, 'companies': companies}


class CustomerValidationService:
    """Validation helpers for customer identifiers and email."""

    @staticmethod
    def validate_cedula(cedula):
        if not cedula:
            return False
        clean = cedula.replace('-', '').replace(' ', '')
        if len(clean) != 11 or not clean.isdigit():
            return False
        try:
            province = int(clean[:3])
            if province < 1 or province > 32:
                return False
        except ValueError:
            return False
        return True

    @staticmethod
    def validate_rnc(rnc):
        if not rnc:
            return False
        clean = rnc.replace('-', '').replace(' ', '')
        if len(clean) not in [9, 11] or not clean.isdigit():
            return False
        return True

    @staticmethod
    def validate_email(email):
        if not email:
            return True
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return bool(re.match(pattern, email))

    def validate_id(self, id_type, id_number):
        if id_type == 'cedula':
            if not self.validate_cedula(id_number):
                return False, 'Invalid cedula format. Must have 11 digits.'
        elif id_type == 'rnc':
            if not self.validate_rnc(id_number):
                return False, 'Invalid RNC format. Must have 9 or 11 digits.'
        return True, None


class CustomerController:
    """Business logic for customers."""

    def __init__(self):
        self.model = CustomerModel()
        self.validator = CustomerValidationService()

    def _check_access(self, user_id, company_id):
        result = (
            self.model.supabase.table('company_users')
            .select('id, company_role, is_owner')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def _ensure_customer_view_access(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._check_access(user['id'], company_id)
        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.CUSTOMER_VIEW_ROLES:
            raise PermissionError('You do not have access to this company')
        return membership

    def _ensure_customer_write_access(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._check_access(user['id'], company_id)
        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in CompanyRoles.CUSTOMER_WRITE_ROLES:
            raise PermissionError('Your role cannot manage customers in this company')
        return membership

    def list_customers(self, user, company_id, search=None, customer_type=None):
        self._ensure_customer_view_access(user, company_id)
        customers = self.model.get_by_company(company_id, search, customer_type)
        stats = self.model.get_stats(company_id)
        return customers, stats

    def get_customer(self, user, customer_id):
        customer = self.model.get_by_id(customer_id)
        if not customer:
            raise ValueError('Customer not found')
        self._ensure_customer_view_access(user, customer['company_id'])
        return customer

    def create_customer(self, user, data):
        required = ['company_id', 'id_number', 'name']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        company_id = data['company_id']
        id_type = data.get('id_type', 'cedula')
        id_number = data['id_number']

        self._ensure_customer_write_access(user, company_id)

        is_valid, error = self.validator.validate_id(id_type, id_number)
        if not is_valid:
            raise ValueError(error)

        if data.get('email') and not self.validator.validate_email(data['email']):
            raise ValueError('Invalid email format')

        if self.model.id_number_exists(company_id, id_number):
            raise ValueError('A customer with this ID number already exists')

        customer_data = {
            'company_id': company_id,
            'id_type': id_type,
            'id_number': id_number,
            'customer_type': data.get('customer_type', 'persona'),
            'name': data['name'],
            'trade_name': data.get('trade_name'),
            'email': data.get('email'),
            'phone': data.get('phone'),
            'celular': data.get('celular'),
            'address': data.get('address'),
            'city': data.get('city'),
            'province': data.get('province'),
            'zip_code': data.get('zip_code'),
            'country': data.get('country', 'Republica Dominicana'),
            'has_tax': data.get('has_tax', True),
            'credit_limit': data.get('credit_limit', 0.00),
            'credit_days': data.get('credit_days', 0),
            'notes': data.get('notes'),
            'created_by': user['id'],
        }
        return self.model.create(customer_data)

    def update_customer(self, user, customer_id, data):
        customer = self.model.get_by_id(customer_id)
        if not customer:
            raise ValueError('Customer not found')

        self._ensure_customer_write_access(user, customer['company_id'])

        if data.get('email') and not self.validator.validate_email(data['email']):
            raise ValueError('Invalid email format')

        if data.get('id_number') and data['id_number'] != customer['id_number']:
            id_type = data.get('id_type', customer['id_type'])
            is_valid, error = self.validator.validate_id(id_type, data['id_number'])
            if not is_valid:
                raise ValueError(error)
            if self.model.id_number_exists(customer['company_id'], data['id_number'], exclude_id=customer_id):
                raise ValueError('A customer with this ID number already exists')

        return self.model.update(customer_id, data)

    def delete_customer(self, user, customer_id):
        customer = self.model.get_by_id(customer_id)
        if not customer:
            raise ValueError('Customer not found')
        self._ensure_customer_write_access(user, customer['company_id'])
        self.model.deactivate(customer_id)


@customers_bp.route('/customers', methods=['GET'])
@token_required
def list_customers():
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        search = request.args.get('search', '')
        customer_type = request.args.get('customer_type')

        controller = CustomerController()
        customers, stats = controller.list_customers(request.user, company_id, search or None, customer_type)
        return jsonify({'success': True, 'data': customers, 'stats': stats}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except Exception as error:
        print(f'Error list_customers: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers', methods=['POST'])
@token_required
def create_customer():
    try:
        controller = CustomerController()
        data = request.get_json()
        customer = controller.create_customer(request.user, data)
        return jsonify({'success': True, 'message': 'Customer created successfully', 'data': customer}), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        print(f'Error create_customer: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/stats', methods=['GET'])
@token_required
def stats_customers():
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400
        controller = CustomerController()
        controller._ensure_customer_view_access(request.user, company_id)
        stats = controller.model.get_stats(company_id)
        return jsonify({'success': True, 'data': stats}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except Exception as error:
        print(f'Error stats_customers: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/upload-avatar', methods=['POST'])
@token_required
def upload_customer_avatar():
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        file = request.files['file']

        if not file or file.filename == '':
            return jsonify({'success': False, 'error': 'Empty filename'}), 400

        allowed = {'png', 'jpg', 'jpeg', 'gif', 'webp'}
        ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        if ext not in allowed:
            return jsonify({'success': False, 'error': f'Extension not allowed. Use: {", ".join(allowed)}'}), 400

        filename = f'{uuid.uuid4().hex}.{ext}'

        model = CustomerModel()
        model.supabase.storage.from_('avatares-clientes').upload(
            filename,
            file.read(),
            {'content-type': file.content_type, 'upsert': 'true'},
        )
        public_url = model.supabase.storage.from_('avatares-clientes').get_public_url(filename)

        print(f'Avatar uploaded: {filename}')
        return jsonify({'success': True, 'data': {'url': public_url}}), 200
    except Exception as error:
        print(f'Error upload_customer_avatar: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/<int:customer_id>', methods=['GET'])
@token_required
def get_customer(customer_id):
    try:
        controller = CustomerController()
        customer = controller.get_customer(request.user, customer_id)
        return jsonify({'success': True, 'data': customer}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f'Error get_customer: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/<int:customer_id>', methods=['PUT'])
@token_required
def update_customer(customer_id):
    try:
        controller = CustomerController()
        data = request.get_json()
        customer = controller.update_customer(request.user, customer_id, data)
        return jsonify({'success': True, 'message': 'Customer updated successfully', 'data': customer}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        print(f'Error update_customer: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/<int:customer_id>', methods=['DELETE'])
@token_required
def delete_customer(customer_id):
    try:
        controller = CustomerController()
        controller.delete_customer(request.user, customer_id)
        return jsonify({'success': True, 'message': 'Customer deactivated successfully'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f'Error delete_customer: {error}')
        return jsonify({'success': False, 'error': str(error)}), 500
