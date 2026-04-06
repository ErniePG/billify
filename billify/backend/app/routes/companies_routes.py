"""
Rutas para gestión de Empresas (Companies)
Refactorizado a inglés — arquitectura POO con Models y Controllers
"""

from flask import Blueprint, request, jsonify
import os
from supabase import create_client
from app.middleware.permissions_middleware import (
    token_required,
    super_admin_required,
    empresa_admin_required
)
from app.utils.constants import CompanyRoles

companies_bp = Blueprint('companies', __name__)


# ============================================================
# MODELO: CompanyModel
# Maneja el acceso a datos de la tabla 'companies'
# ============================================================

class CompanyModel:
    """Modelo para operaciones CRUD sobre la tabla companies."""

    def __init__(self):
        # Inicializar cliente de Supabase
        self.supabase = self._get_client()

    def _get_client(self):
        """Crea y retorna el cliente de Supabase."""
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_KEY")
        if not url or not key:
            raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
        return create_client(url, key)

    def _attach_branch_counts(self, companies):
        """Adjunta el total de sucursales por empresa."""
        if not companies:
            return []

        company_ids = [company['id'] for company in companies]
        branch_result = self.supabase.table('branches') \
            .select('company_id, is_active') \
            .in_('company_id', company_ids) \
            .execute()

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
        """Retorna todas las empresas activas (solo para super admin)."""
        result = self.supabase.table('companies') \
            .select('*') \
            .eq('is_active', True) \
            .order('created_at', desc=True) \
            .execute()
        return self._attach_branch_counts(result.data or [])

    def get_by_user(self, user_id):
        """Retorna las empresas donde el usuario es miembro."""
        memberships = self.supabase.table('company_users') \
            .select('company_id, company_role, is_owner') \
            .eq('user_id', user_id) \
            .execute()

        if not memberships.data:
            return []

        company_ids = [m['company_id'] for m in memberships.data]

        result = self.supabase.table('companies') \
            .select('*') \
            .in_('id', company_ids) \
            .eq('is_active', True) \
            .order('created_at', desc=True) \
            .execute()

        companies = result.data or []

        # Agregar info del rol del usuario en cada empresa
        for company in companies:
            membership = next(
                (m for m in memberships.data if m['company_id'] == company['id']),
                None
            )
            if membership:
                company['my_role'] = membership['company_role']
                company['is_owner'] = membership['is_owner']

        return self._attach_branch_counts(companies)

    def get_by_id(self, company_id):
        """Retorna una empresa por su ID."""
        result = self.supabase.table('companies') \
            .select('*') \
            .eq('id', company_id) \
            .single() \
            .execute()
        company = result.data
        if not company:
            return None
        return self._attach_branch_counts([company])[0]

    def rnc_exists(self, rnc):
        """Verifica si ya existe una empresa con ese RNC."""
        result = self.supabase.table('companies') \
            .select('id') \
            .eq('rnc', rnc) \
            .execute()
        return bool(result.data)

    def create(self, user_id, data):
        """
        Crea una empresa y asigna al usuario como owner.
        Usa la función SQL create_company_with_owner.
        """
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
                'p_tax_regime': data['tax_regime']
            }
        ).execute()

        if not result.data or not result.data[0]['success']:
            raise Exception(result.data[0]['message'] if result.data else 'Error creating company')

        company_id = result.data[0]['company_id']
        return self.get_by_id(company_id)

    def update(self, company_id, data):
        """Actualiza los campos permitidos de una empresa."""
        allowed = ['legal_name', 'trade_name', 'address', 'phone', 'email', 'logo_url', 'tax_regime']
        update_data = {k: v for k, v in data.items() if k in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        result = self.supabase.table('companies') \
            .update(update_data) \
            .eq('id', company_id) \
            .execute()

        return result.data[0] if result.data else None

    def deactivate(self, company_id):
        """Desactiva una empresa (soft delete)."""
        result = self.supabase.table('companies') \
            .update({'is_active': False}) \
            .eq('id', company_id) \
            .execute()
        return bool(result.data)

    def is_member(self, user_id, company_id):
        """Verifica si el usuario pertenece a la empresa."""
        result = self.supabase.table('company_users') \
            .select('id') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()
        return bool(result.data)

    def is_owner(self, user_id, company_id):
        """Verifica si el usuario es owner de la empresa."""
        result = self.supabase.table('company_users') \
            .select('is_owner') \
            .eq('user_id', user_id) \
            .eq('company_id', company_id) \
            .execute()
        return bool(result.data) and result.data[0]['is_owner']


# ============================================================
# MODELO: MemberModel
# Maneja la relación empresa-usuarios (company_users)
# ============================================================

class MemberModel:
    """Modelo para gestión de miembros de una empresa."""

    def __init__(self):
        self.supabase = self._get_client()

    def _get_client(self):
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_KEY")
        return create_client(url, key)

    def get_by_company(self, company_id):
        """Retorna todos los miembros de una empresa."""
        result = self.supabase.table('company_users') \
            .select('*, users(id, email, first_name, last_name, phone, is_active)') \
            .eq('company_id', company_id) \
            .order('is_owner', desc=True) \
            .execute()
        return result.data or []

    def find_user_by_email(self, email):
        """Busca un usuario por email."""
        result = self.supabase.table('users') \
            .select('id') \
            .eq('email', email) \
            .execute()
        return result.data[0] if result.data else None

    def is_already_member(self, company_id, user_id):
        """Verifica si el usuario ya es miembro de la empresa."""
        result = self.supabase.table('company_users') \
            .select('id') \
            .eq('company_id', company_id) \
            .eq('user_id', user_id) \
            .execute()
        return bool(result.data)

    def add_member(self, company_id, user_id, role):
        """Agrega un miembro a la empresa."""
        result = self.supabase.table('company_users') \
            .insert({
                'company_id': company_id,
                'user_id': user_id,
                'company_role': role,
                'is_owner': False
            }) \
            .execute()
        return result.data[0] if result.data else None

    def update_role(self, company_id, user_id, new_role):
        """Actualiza el rol de un miembro."""
        result = self.supabase.table('company_users') \
            .update({'company_role': new_role}) \
            .eq('company_id', company_id) \
            .eq('user_id', user_id) \
            .execute()
        return result.data[0] if result.data else None

    def remove_member(self, company_id, user_id):
        """Elimina un miembro de la empresa."""
        self.supabase.table('company_users') \
            .delete() \
            .eq('company_id', company_id) \
            .eq('user_id', user_id) \
            .execute()

    def get_member(self, company_id, user_id):
        """Obtiene los datos de membresía de un usuario."""
        result = self.supabase.table('company_users') \
            .select('*') \
            .eq('company_id', company_id) \
            .eq('user_id', user_id) \
            .execute()
        return result.data[0] if result.data else None


# ============================================================
# CONTROLADOR: CompanyController
# Lógica de negocio para el módulo de empresas
# ============================================================

class CompanyController:
    """Controlador que orquesta las operaciones del módulo de empresas."""

    def __init__(self):
        self.company_model = CompanyModel()
        self.member_model = MemberModel()

    # Roles válidos para miembros de empresa
    VALID_ROLES = ['admin', 'contador', 'cajero', 'vendedor', 'empleado']

    def _get_membership(self, user_id, company_id):
        return self.member_model.get_member(company_id, user_id)

    def _ensure_company_admin(self, user, company_id):
        if user.get('is_super_admin'):
            return None

        membership = self._get_membership(user['id'], company_id)
        if not membership:
            raise PermissionError('You do not have access to this company')

        role = 'owner' if membership.get('is_owner') else membership.get('company_role')
        if role not in CompanyRoles.ADMIN_ROLES:
            raise PermissionError('Only owner or admin can manage this company')

        return membership

    def list_companies(self, user):
        """
        Lista las empresas según el rol del usuario.
        Super admin ve todas. Usuario normal solo las suyas.
        """
        if user.get('is_super_admin'):
            companies = self.company_model.get_all_active()
        else:
            companies = self.company_model.get_by_user(user['id'])
        return companies

    def get_company(self, user, company_id):
        """Obtiene una empresa verificando acceso."""
        if not user.get('is_super_admin'):
            if not self.company_model.is_member(user['id'], company_id):
                raise PermissionError('You do not have access to this company')

        company = self.company_model.get_by_id(company_id)
        if not company:
            raise ValueError('Company not found')
        return company

    def create_company(self, user, data):
        """Crea una empresa con validaciones."""
        # Campos requeridos
        required = ['rnc', 'legal_name', 'tax_regime']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        # Validar RNC
        rnc_clean = data['rnc'].replace('-', '')
        if not rnc_clean.isdigit() or len(rnc_clean) not in [9, 11]:
            raise ValueError('Invalid RNC (must have 9 or 11 digits)')

        # Verificar duplicado
        if self.company_model.rnc_exists(data['rnc']):
            raise ValueError('A company with this RNC already exists')

        return self.company_model.create(user['id'], data)

    def update_company(self, user, company_id, data):
        """Actualiza una empresa con verificación de permisos."""
        self._ensure_company_admin(user, company_id)
        return self.company_model.update(company_id, data)

    def delete_company(self, user, company_id):
        """Desactiva una empresa (solo owner o super admin)."""
        if not user.get('is_super_admin'):
            if not self.company_model.is_owner(user['id'], company_id):
                raise PermissionError('Only the owner can delete a company')

        return self.company_model.deactivate(company_id)

    def list_members(self, user, company_id):
        """Lista todos los miembros de una empresa."""
        self._ensure_company_admin(user, company_id)
        return self.member_model.get_by_company(company_id)

    def add_member(self, user, company_id, email, role):
        """Agrega un miembro a la empresa por email."""
        self._ensure_company_admin(user, company_id)
        # Validar rol
        if role == 'owner':
            raise PermissionError('Cannot assign owner role')
        if role not in self.VALID_ROLES:
            raise ValueError(f'Invalid role. Valid roles: {", ".join(self.VALID_ROLES)}')

        # Buscar usuario por email
        target_user = self.member_model.find_user_by_email(email)
        if not target_user:
            raise ValueError('User not found. They must register first.')

        # Verificar si ya es miembro
        if self.member_model.is_already_member(company_id, target_user['id']):
            raise ValueError('User is already a member of this company')

        return self.member_model.add_member(company_id, target_user['id'], role)

    def update_member_role(self, user, company_id, user_id, new_role):
        """Actualiza el rol de un miembro."""
        self._ensure_company_admin(user, company_id)
        if new_role == 'owner':
            raise PermissionError('Cannot assign owner role')
        if new_role not in self.VALID_ROLES:
            raise ValueError(f'Invalid role. Valid: {", ".join(self.VALID_ROLES)}')

        member = self.member_model.get_member(company_id, user_id)
        if not member:
            raise ValueError('User is not a member of this company')
        if member['is_owner']:
            raise PermissionError('Cannot change the role of the owner')

        return self.member_model.update_role(company_id, user_id, new_role)

    def remove_member(self, user, company_id, user_id):
        """Elimina un miembro de la empresa."""
        self._ensure_company_admin(user, company_id)
        member = self.member_model.get_member(company_id, user_id)
        if not member:
            raise ValueError('User is not a member of this company')
        if member['is_owner']:
            raise PermissionError('Cannot remove the owner')

        self.member_model.remove_member(company_id, user_id)


# ============================================================
# RUTAS HTTP
# ============================================================

@companies_bp.route('/companies', methods=['GET'])
@token_required
def list_companies():
    """GET /api/companies — Lista empresas del usuario."""
    try:
        controller = CompanyController()
        companies = controller.list_companies(request.user)
        return jsonify({'success': True, 'data': companies}), 200
    except Exception as e:
        print(f"❌ Error list_companies: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['GET'])
@token_required
def get_company(company_id):
    """GET /api/companies/:id — Obtiene una empresa específica."""
    try:
        controller = CompanyController()
        company = controller.get_company(request.user, company_id)
        return jsonify({'success': True, 'data': company}), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"❌ Error get_company: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies', methods=['POST'])
@token_required
def create_company():
    """POST /api/companies — Crea una nueva empresa."""
    try:
        controller = CompanyController()
        data = request.get_json()
        company = controller.create_company(request.user, data)
        return jsonify({
            'success': True,
            'message': 'Company created successfully. You are the owner.',
            'data': company
        }), 201
    except ValueError as e:
        status = 409 if 'already exists' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        print(f"❌ Error create_company: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['PUT'])
@empresa_admin_required()
def update_company(company_id):
    """PUT /api/companies/:id — Actualiza una empresa."""
    try:
        controller = CompanyController()
        data = request.get_json()
        company = controller.update_company(request.user, company_id, data)
        return jsonify({
            'success': True,
            'message': 'Company updated successfully',
            'data': company
        }), 200
    except (PermissionError, ValueError) as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"❌ Error update_company: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>', methods=['DELETE'])
@token_required
def delete_company(company_id):
    """DELETE /api/companies/:id — Desactiva una empresa."""
    try:
        controller = CompanyController()
        controller.delete_company(request.user, company_id)
        return jsonify({
            'success': True,
            'message': 'Company deactivated successfully'
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        print(f"❌ Error delete_company: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


# ---- Endpoints de miembros ----

@companies_bp.route('/companies/<int:company_id>/members', methods=['GET'])
@empresa_admin_required()
def list_members(company_id):
    """GET /api/companies/:id/members — Lista miembros de una empresa."""
    try:
        controller = CompanyController()
        members = controller.list_members(request.user, company_id)
        return jsonify({'success': True, 'data': members}), 200
    except Exception as e:
        print(f"❌ Error list_members: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>/members/invite', methods=['POST'])
@empresa_admin_required()
def invite_member(company_id):
    """POST /api/companies/:id/members/invite — Invita un usuario."""
    try:
        data = request.get_json()
        if 'user_email' not in data:
            return jsonify({'success': False, 'error': 'user_email is required'}), 400

        controller = CompanyController()
        member = controller.add_member(
            request.user,
            company_id,
            data['user_email'],
            data.get('company_role', 'empleado')
        )
        return jsonify({
            'success': True,
            'message': f'User added with role {data.get("company_role", "empleado")}',
            'data': member
        }), 201
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        status = 409 if 'already' in str(e) else 404 if 'not found' in str(e) else 400
        return jsonify({'success': False, 'error': str(e)}), status
    except Exception as e:
        print(f"❌ Error invite_member: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>/members/<user_id>/role', methods=['PUT'])
@empresa_admin_required()
def update_member_role(company_id, user_id):
    """PUT /api/companies/:id/members/:user_id/role — Actualiza rol de miembro."""
    try:
        data = request.get_json()
        if 'company_role' not in data:
            return jsonify({'success': False, 'error': 'company_role is required'}), 400

        controller = CompanyController()
        member = controller.update_member_role(request.user, company_id, user_id, data['company_role'])
        return jsonify({
            'success': True,
            'message': f'Role updated to {data["company_role"]}',
            'data': member
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"❌ Error update_member_role: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500


@companies_bp.route('/companies/<int:company_id>/members/<user_id>', methods=['DELETE'])
@empresa_admin_required()
def remove_member(company_id, user_id):
    """DELETE /api/companies/:id/members/:user_id — Elimina un miembro."""
    try:
        controller = CompanyController()
        controller.remove_member(request.user, company_id, user_id)
        return jsonify({
            'success': True,
            'message': 'Member removed from company'
        }), 200
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"❌ Error remove_member: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500
