"""
Rutas para gestiÃƒÂ³n de Usuarios y Roles
Refactorizado a inglÃƒÂ©s Ã¢â‚¬â€ arquitectura POO
Nota: roles.nombre Ã¢â€ â€™ roles.name despuÃƒÂ©s de la migraciÃƒÂ³n
"""

from flask import Blueprint, request, jsonify
import os
from supabase import create_client
from app.middleware.permissions_middleware import (
    super_admin_required,
)
from app.utils.safe_logging import log_exception

users_bp = Blueprint('users', __name__)


# ============================================================
# MODELO: UserModel
# Maneja el acceso a datos de la tabla 'users' y 'roles'
# ============================================================

class UserModel:
    """Modelo para operaciones sobre la tabla users."""

    def __init__(self):
        self.supabase = self._get_client()

    def _get_client(self):
        url = os.getenv("SUPABASE_URL")
        key = os.getenv("SUPABASE_KEY")
        if not url or not key:
            raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
        return create_client(url, key)

    def get_all(self):
        """Retorna todos los usuarios con su rol."""
        response = self.supabase.table('users') \
            .select('*') \
            .execute()

        users = []
        for user in (response.data or []):
            user_data = dict(user)
            # Obtener rol si tiene rol_id
            if user.get('rol_id'):
                role = self.supabase.table('roles') \
                    .select('*') \
                    .eq('id', user['rol_id']) \
                    .execute()
                user_data['role'] = role.data[0] if role.data else None
            else:
                user_data['role'] = None
            users.append(user_data)

        return users

    def get_by_id(self, user_id):
        """Retorna un usuario por su ID con su rol."""
        response = self.supabase.table('users') \
            .select('*, roles(id, name, description)') \
            .eq('id', str(user_id)) \
            .single() \
            .execute()
        return response.data

    def update(self, user_id, data):
        """Actualiza campos permitidos de un usuario."""
        allowed = ['first_name', 'last_name', 'phone', 'rol_id', 'company_id', 'is_active']
        update_data = {k: v for k, v in data.items() if k in allowed}

        if not update_data:
            raise ValueError('No valid fields to update')

        response = self.supabase.table('users') \
            .update(update_data) \
            .eq('id', str(user_id)) \
            .execute()

        return response.data[0] if response.data else None

    def assign_role(self, user_id, role_id):
        """Asigna un rol a un usuario."""
        response = self.supabase.table('users') \
            .update({'rol_id': role_id}) \
            .eq('id', user_id) \
            .execute()

        if not response.data:
            raise ValueError('User not found')

        return self.get_by_id(user_id)

    def toggle_active(self, user_id):
        """Alterna el estado activo/inactivo de un usuario."""
        current = self.supabase.table('users') \
            .select('is_active') \
            .eq('id', user_id) \
            .execute()

        if not current.data:
            raise ValueError('User not found')

        new_state = not current.data[0]['is_active']
        self.supabase.table('users') \
            .update({'is_active': new_state}) \
            .eq('id', user_id) \
            .execute()

        return self.get_by_id(user_id), new_state

    def get_all_roles(self):
        """Retorna todos los roles del sistema."""
        response = self.supabase.table('roles') \
            .select('*') \
            .order('name') \
            .execute()
        return response.data or []

    def get_role_permissions(self, role_id):
        """Retorna los permisos de un rol."""
        response = self.supabase.table('role_permissions') \
            .select('permissions(*)') \
            .eq('role_id', role_id) \
            .execute()
        return [item['permissions'] for item in (response.data or [])]


# ============================================================
# CONTROLADOR: UserController
# LÃƒÂ³gica de negocio para el mÃƒÂ³dulo de usuarios
# ============================================================

class UserController:
    """Controlador para las operaciones del mÃƒÂ³dulo de usuarios."""

    def __init__(self):
        self.model = UserModel()

    def list_users(self):
        """Lista todos los usuarios del sistema."""
        return self.model.get_all()

    def get_user(self, user_id):
        """Obtiene un usuario por su ID."""
        user = self.model.get_by_id(user_id)
        if not user:
            raise ValueError('User not found')
        return user

    def update_user(self, user_id, data):
        """Actualiza datos de un usuario."""
        user = self.model.update(user_id, data)
        if not user:
            raise ValueError('User not found')
        return user

    def assign_role(self, user_id, role_id):
        """Asigna un rol a un usuario (solo super admin)."""
        return self.model.assign_role(user_id, role_id)

    def toggle_user(self, user_id):
        """Activa o desactiva un usuario."""
        return self.model.toggle_active(user_id)

    def list_roles(self):
        """Lista todos los roles disponibles."""
        return self.model.get_all_roles()

    def get_role_permissions(self, role_id):
        """Obtiene los permisos de un rol especÃƒÂ­fico."""
        return self.model.get_role_permissions(role_id)


# ============================================================
# RUTAS HTTP
# ============================================================

@users_bp.route('/users', methods=['GET'])
@super_admin_required
def list_users():
    """GET /api/users Ã¢â‚¬â€ Lista todos los usuarios del sistema."""
    try:
        controller = UserController()
        users = controller.list_users()
        return jsonify({'success': True, 'data': users}), 200
    except Exception as e:
        log_exception('Error list_users', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/users/<uuid:user_id>', methods=['GET'])
@super_admin_required
def get_user(user_id):
    """GET /api/users/:id Ã¢â‚¬â€ Obtiene un usuario especÃƒÂ­fico."""
    try:
        controller = UserController()
        user = controller.get_user(user_id)
        return jsonify({'success': True, 'data': user}), 200
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/users/<uuid:user_id>', methods=['PUT'])
@super_admin_required
def update_user(user_id):
    """PUT /api/users/:id Ã¢â‚¬â€ Actualiza datos de un usuario."""
    try:
        controller = UserController()
        data = request.get_json()
        user = controller.update_user(user_id, data)
        return jsonify({
            'success': True,
            'message': 'User updated successfully',
            'data': user
        }), 200
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/users/<user_id>/role', methods=['PUT'])
@super_admin_required
def assign_role(user_id):
    """PUT /api/users/:id/role Ã¢â‚¬â€ Asigna un rol (solo super admin)."""
    try:
        data = request.get_json()

        if 'rol_id' not in data:
            return jsonify({'success': False, 'error': 'rol_id is required'}), 400

        controller = UserController()
        user = controller.assign_role(user_id, data['rol_id'])
        return jsonify({
            'success': True,
            'message': 'Role assigned successfully',
            'data': user
        }), 200
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        log_exception('Error assign_role', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/users/<user_id>/toggle', methods=['PUT'])
@super_admin_required
def toggle_user(user_id):
    """PUT /api/users/:id/toggle Ã¢â‚¬â€ Activa o desactiva un usuario."""
    try:
        controller = UserController()
        user, new_state = controller.toggle_user(user_id)
        return jsonify({
            'success': True,
            'message': f'User {"activated" if new_state else "deactivated"} successfully',
            'data': user
        }), 200
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        log_exception('Error toggle_user', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/roles', methods=['GET'])
@super_admin_required
def list_roles():
    """GET /api/roles Ã¢â‚¬â€ Lista todos los roles disponibles."""
    try:
        controller = UserController()
        roles = controller.list_roles()
        return jsonify({'success': True, 'data': roles}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500


@users_bp.route('/roles/<int:role_id>/permissions', methods=['GET'])
@super_admin_required
def get_role_permissions(role_id):
    """GET /api/roles/:id/permissions Ã¢â‚¬â€ Permisos de un rol."""
    try:
        controller = UserController()
        permissions = controller.get_role_permissions(role_id)
        return jsonify({'success': True, 'data': permissions}), 200
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 500
