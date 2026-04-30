"""
Rutas de Autenticación
Billify usa Supabase Auth — NO SQLAlchemy, NO Flask-JWT.
El registro y login ocurre del lado del frontend con el SDK de Supabase.
Este archivo solo expone endpoints auxiliares que el backend necesita.
"""

from flask import Blueprint, request, jsonify
from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.utils.safe_logging import log_exception

auth_bp = Blueprint('auth', __name__)


# ============================================================
# GET /api/auth/me
# Obtener datos del usuario autenticado
# ============================================================

@auth_bp.route('/auth/me', methods=['GET'])
@token_required
def get_current_user():
    """
    Retorna el perfil completo del usuario autenticado.
    El token ya fue validado por el middleware token_required.
    """
    try:
        supabase = get_supabase_client()

        # Obtener usuario con su rol
        user_data = supabase.table('users') \
            .select('*, roles(id, name, description)') \
            .eq('id', request.user['id']) \
            .single() \
            .execute()

        if not user_data.data:
            return jsonify({'success': False, 'error': 'User not found'}), 404

        # Obtener empresas del usuario
        companies = supabase.table('company_users') \
            .select('company_id, company_role, is_owner, companies(id, legal_name, rnc, logo_url)') \
            .eq('user_id', request.user['id']) \
            .execute()

        user = user_data.data
        user['companies'] = companies.data or []

        return jsonify({'success': True, 'data': user}), 200

    except Exception as e:
        log_exception('Error get_current_user', e)
        return jsonify({'success': False, 'error': str(e)}), 500


# ============================================================
# PUT /api/auth/profile
# Actualizar perfil del usuario autenticado
# ============================================================

@auth_bp.route('/auth/profile', methods=['PUT'])
@token_required
def update_profile():
    """
    Actualiza el perfil del usuario autenticado.
    Solo campos seguros (no email, no rol).
    """
    try:
        supabase = get_supabase_client()
        data = request.get_json()

        # Solo campos permitidos para auto-actualización
        allowed = ['first_name', 'last_name', 'phone']
        update_data = {k: v for k, v in data.items() if k in allowed}

        if not update_data:
            return jsonify({'success': False, 'error': 'No valid fields to update'}), 400

        result = supabase.table('users') \
            .update(update_data) \
            .eq('id', request.user['id']) \
            .execute()

        return jsonify({
            'success': True,
            'message': 'Profile updated successfully',
            'data': result.data[0] if result.data else None
        }), 200

    except Exception as e:
        log_exception('Error update_profile', e)
        return jsonify({'success': False, 'error': str(e)}), 500


# ============================================================
# POST /api/auth/avatar
# Subir avatar del usuario autenticado
# ============================================================

@auth_bp.route('/auth/avatar', methods=['POST'])
@token_required
def upload_avatar():
    """
    Sube un avatar para el usuario autenticado.
    Guarda en el bucket 'avatars' de Supabase Storage.
    """
    try:
        if 'file' not in request.files:
            return jsonify({'success': False, 'error': 'No file provided'}), 400

        file = request.files['file']

        if file.filename == '':
            return jsonify({'success': False, 'error': 'No file selected'}), 400

        # Validar tipo de archivo
        allowed_extensions = {'png', 'jpg', 'jpeg', 'webp'}
        ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else ''
        if ext not in allowed_extensions:
            return jsonify({'success': False, 'error': f'Extension not allowed. Use: {", ".join(allowed_extensions)}'}), 400

        # Validar tamaño (máximo 2MB)
        file_bytes = file.read()
        if len(file_bytes) > 2 * 1024 * 1024:
            return jsonify({'success': False, 'error': 'File must not exceed 2MB'}), 400

        import uuid
        filename = f"{request.user['id']}/{uuid.uuid4()}.{ext}"

        supabase = get_supabase_client()

        # Subir al bucket avatars
        supabase.storage.from_('avatars').upload(
            filename,
            file_bytes,
            {'content-type': file.content_type, 'upsert': 'true'}
        )

        # Obtener URL pública
        public_url = supabase.storage.from_('avatars').get_public_url(filename)

        # Actualizar avatar_url en users
        supabase.table('users') \
            .update({'avatar_url': public_url}) \
            .eq('id', request.user['id']) \
            .execute()

        return jsonify({
            'success': True,
            'message': 'Avatar uploaded successfully',
            'data': {'avatar_url': public_url}
        }), 200

    except Exception as e:
        log_exception('Error upload_avatar', e, include_traceback=True)
        return jsonify({'success': False, 'error': str(e)}), 500

