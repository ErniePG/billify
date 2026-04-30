import uuid

from flask import Blueprint, jsonify, request
from postgrest.exceptions import APIError

from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.services.AuditService import AuditService
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions
from app.utils.safe_logging import log_exception
from app.utils.validators import (
    EMAIL_VALIDATION_MESSAGE,
    validate_cedula_rd,
    validate_email as validate_email_address,
    validate_rnc_rd,
)

customers_bp = Blueprint('customers', __name__)


def _is_missing_customer_column(error, column_name):
    message = str(error).lower()
    return (
        'customers' in message
        and column_name.lower() in message
        and ('column' in message or 'schema cache' in message or 'does not exist' in message)
    )


class CustomerModel:
    """CRUD access for the customers table."""

    LEGACY_OPTIONAL_FIELDS = {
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
        'retention_rate',
        'preferred_currency',
        'credit_limit',
        'credit_days',
        'notes',
        'avatar_url',
    }

    def __init__(self):
        self.supabase = get_supabase_client()

    @staticmethod
    def _normalize_customer_record(customer):
        if not customer:
            return customer

        customer.setdefault('preferred_currency', None)
        return customer

    @classmethod
    def _drop_unsupported_customer_fields(cls, data, error):
        fallback_data = dict(data)
        removed_fields = []

        for field in cls.LEGACY_OPTIONAL_FIELDS:
            if field in fallback_data and _is_missing_customer_column(error, field):
                fallback_data.pop(field, None)
                removed_fields.append(field)

        return fallback_data, removed_fields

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
        return [self._normalize_customer_record(customer) for customer in (result.data or [])]

    def get_by_id(self, customer_id):
        result = (
            self.supabase.table('customers')
            .select('*')
            .eq('id', customer_id)
            .single()
            .execute()
        )
        return self._normalize_customer_record(result.data)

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
        payload = dict(data)

        while True:
            try:
                result = self.supabase.table('customers').insert(payload).execute()
                customer = result.data[0] if result.data else None
                return self._normalize_customer_record(customer)
            except APIError as error:
                payload, removed_fields = self._drop_unsupported_customer_fields(payload, error)
                if not removed_fields:
                    raise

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
            'retention_rate',
            'preferred_currency',
            'credit_limit',
            'credit_days',
            'notes',
            'is_active',
            'avatar_url',
        ]
        update_data = {key: value for key, value in data.items() if key in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        payload = dict(update_data)

        while True:
            try:
                result = (
                    self.supabase.table('customers')
                    .update(payload)
                    .eq('id', customer_id)
                    .execute()
                )
                customer = result.data[0] if result.data else None
                return self._normalize_customer_record(customer)
            except APIError as error:
                payload, removed_fields = self._drop_unsupported_customer_fields(payload, error)
                if not removed_fields:
                    raise
                if not payload:
                    return self.get_by_id(customer_id)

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
        return validate_cedula_rd(cedula)

    @staticmethod
    def validate_rnc(rnc):
        return validate_rnc_rd(rnc)

    @staticmethod
    def validate_email(email):
        return validate_email_address(email)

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
        self.audit_service = AuditService()
        self.permissions = CompanyPermissionService(self.model.supabase)

    def _ensure_customer_view_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'view_customers',
            'You do not have access to customers in this company',
        )

    def _ensure_customer_write_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_customers',
            'Your role cannot manage customers in this company',
        )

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

    def create_customer(self, user, data, ip_address='', user_agent=''):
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
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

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
            'retention_rate': data.get('retention_rate', 0.00),
            'preferred_currency': data.get('preferred_currency') or None,
            'credit_limit': data.get('credit_limit', 0.00),
            'credit_days': data.get('credit_days', 0),
            'notes': data.get('notes'),
            'avatar_url': data.get('avatar_url'),
            'created_by': user['id'],
        }
        customer = self.model.create(customer_data)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.CREATE,
            description=f'Customer {customer["name"]} created',
            company_id=company_id,
            module='customers',
            record_id=customer['id'],
            new_data=customer,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return customer

    def update_customer(self, user, customer_id, data, ip_address='', user_agent=''):
        customer = self.model.get_by_id(customer_id)
        if not customer:
            raise ValueError('Customer not found')

        self._ensure_customer_write_access(user, customer['company_id'])
        if 'preferred_currency' in data and not data.get('preferred_currency'):
            data = {**data, 'preferred_currency': None}

        if data.get('email') and not self.validator.validate_email(data['email']):
            raise ValueError(EMAIL_VALIDATION_MESSAGE)

        if data.get('id_number') and data['id_number'] != customer['id_number']:
            id_type = data.get('id_type', customer['id_type'])
            is_valid, error = self.validator.validate_id(id_type, data['id_number'])
            if not is_valid:
                raise ValueError(error)
            if self.model.id_number_exists(customer['company_id'], data['id_number'], exclude_id=customer_id):
                raise ValueError('A customer with this ID number already exists')

        updated_customer = self.model.update(customer_id, data)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.EDIT,
            description=f'Customer {updated_customer["name"]} updated',
            company_id=customer['company_id'],
            module='customers',
            record_id=customer_id,
            previous_data=customer,
            new_data=updated_customer,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        return updated_customer

    def delete_customer(self, user, customer_id, ip_address='', user_agent=''):
        customer = self.model.get_by_id(customer_id)
        if not customer:
            raise ValueError('Customer not found')
        self._ensure_customer_write_access(user, customer['company_id'])
        self.model.deactivate(customer_id)
        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description=f'Customer {customer["name"]} deactivated',
            company_id=customer['company_id'],
            module='customers',
            record_id=customer_id,
            previous_data=customer,
            new_data={'is_active': False},
            ip_address=ip_address,
            user_agent=user_agent,
        )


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
        log_exception('Error list_customers', error, include_traceback=True)
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers', methods=['POST'])
@token_required
def create_customer():
    try:
        controller = CustomerController()
        data = request.get_json()
        customer = controller.create_customer(
            request.user,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Customer created successfully', 'data': customer}), 201
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        log_exception('Error create_customer', error, include_traceback=True)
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
        log_exception('Error stats_customers', error)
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

        file_bytes = file.read()
        max_size = 2 * 1024 * 1024
        if not file_bytes:
            return jsonify({'success': False, 'error': 'Empty file'}), 400
        if len(file_bytes) > max_size:
            return jsonify({'success': False, 'error': 'The image must not exceed 2MB'}), 400

        filename = f'{uuid.uuid4().hex}.{ext}'

        model = CustomerModel()
        model.supabase.storage.from_('avatares-clientes').upload(
            filename,
            file_bytes,
            {'content-type': file.content_type, 'upsert': 'true'},
        )
        public_url = model.supabase.storage.from_('avatares-clientes').get_public_url(filename)

        return jsonify({'success': True, 'data': {'url': public_url}}), 200
    except Exception as error:
        log_exception('Error upload_customer_avatar', error, include_traceback=True)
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
        log_exception('Error get_customer', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/<int:customer_id>', methods=['PUT'])
@token_required
def update_customer(customer_id):
    try:
        controller = CustomerController()
        data = request.get_json()
        customer = controller.update_customer(
            request.user,
            customer_id,
            data,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Customer updated successfully', 'data': customer}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        status = 409 if 'already exists' in str(error) else 400
        return jsonify({'success': False, 'error': str(error)}), status
    except Exception as error:
        log_exception('Error update_customer', error)
        return jsonify({'success': False, 'error': str(error)}), 500


@customers_bp.route('/customers/<int:customer_id>', methods=['DELETE'])
@token_required
def delete_customer(customer_id):
    try:
        controller = CustomerController()
        controller.delete_customer(
            request.user,
            customer_id,
            ip_address=request.remote_addr or '',
            user_agent=request.headers.get('User-Agent', ''),
        )
        return jsonify({'success': True, 'message': 'Customer deactivated successfully'}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        log_exception('Error delete_customer', error)
        return jsonify({'success': False, 'error': str(error)}), 500
