"""Authentication and authorization middleware."""

import os
import time
from datetime import datetime
from functools import wraps
from threading import Lock

import httpx
from flask import jsonify, request

from app.core.supabase import get_supabase_client, reset_supabase_client
from app.utils.company_permissions import CompanyPermissionService

_TOKEN_CACHE_TTL_SECONDS = 300
_token_cache = {}
_token_cache_lock = Lock()
_SUPER_ADMIN_EMAIL = os.getenv('SUPER_ADMIN_EMAIL', 'erniepichardog@gmail.com').strip().lower()


def _read_auth_user_value(auth_user, key, default=None):
    """Read a field from a Supabase auth user object or dict."""

    if isinstance(auth_user, dict):
        return auth_user.get(key, default)
    return getattr(auth_user, key, default)


def _normalize_profile_value(value):
    """Normalize metadata values before persisting them."""

    if isinstance(value, str):
        value = value.strip()
        return value or None
    return value


def _split_full_name(value):
    """Split a full name from OAuth providers into first and last name."""

    normalized_value = _normalize_profile_value(value)
    if not normalized_value:
        return None, None

    parts = [part for part in normalized_value.split() if part]
    if not parts:
        return None, None

    if len(parts) == 1:
        return parts[0], None

    return parts[0], ' '.join(parts[1:])


def _extract_profile_names(metadata):
    """Normalize name fields from classic signup metadata and Google OAuth metadata."""

    first_name = _normalize_profile_value(metadata.get('first_name'))
    last_name = _normalize_profile_value(metadata.get('last_name'))

    if first_name and last_name:
        return first_name, last_name

    google_first_name = _normalize_profile_value(metadata.get('given_name'))
    google_last_name = _normalize_profile_value(metadata.get('family_name'))

    if not first_name:
        first_name = google_first_name
    if not last_name:
        last_name = google_last_name

    if first_name and last_name:
        return first_name, last_name

    derived_first_name, derived_last_name = _split_full_name(
        metadata.get('full_name') or metadata.get('name')
    )

    return first_name or derived_first_name, last_name or derived_last_name


def _build_profile_from_auth_user(auth_user):
    """Build the minimum public.users payload from auth.users data."""

    metadata = (
        _read_auth_user_value(auth_user, 'user_metadata')
        or _read_auth_user_value(auth_user, 'raw_user_meta_data')
        or {}
    )
    created_at = _read_auth_user_value(auth_user, 'created_at') or datetime.utcnow().isoformat()
    first_name, last_name = _extract_profile_names(metadata)

    profile = {
        'id': str(_read_auth_user_value(auth_user, 'id')),
        'email': _normalize_profile_value(_read_auth_user_value(auth_user, 'email')),
        'first_name': first_name,
        'last_name': last_name,
        'phone': _normalize_profile_value(metadata.get('phone')),
        'avatar_url': _normalize_profile_value(metadata.get('avatar_url'))
        or _normalize_profile_value(metadata.get('picture')),
        'is_active': True,
    }

    profile['created_at'] = created_at
    profile['updated_at'] = created_at

    return profile


def _is_super_admin(user):
    """Check whether a user should be treated as global super admin."""

    email = str((user or {}).get('email') or '').strip().lower()
    return bool((user or {}).get('is_super_admin')) or email == _SUPER_ADMIN_EMAIL


def _ensure_public_user_profile(auth_user):
    """Create or repair the related public.users profile for an auth user."""

    supabase = get_supabase_client()
    profile = _build_profile_from_auth_user(auth_user)

    (
        supabase.table('users')
        .upsert(profile, on_conflict='id')
        .execute()
    )

    user_data = (
        supabase.table('users')
        .select('*')
        .eq('id', profile['id'])
        .execute()
    )

    if user_data.data:
        return user_data.data[0]

    return profile


def _normalize_bearer_token():
    auth_header = request.headers.get('Authorization', '').strip()
    if not auth_header:
        return None

    if auth_header.lower().startswith('bearer '):
        return auth_header[7:].strip()

    return auth_header


def _get_cached_user(token):
    now = time.monotonic()
    with _token_cache_lock:
        cached = _token_cache.get(token)
        if not cached:
            return None
        if cached['expires_at'] <= now:
            _token_cache.pop(token, None)
            return None
        return dict(cached['user'])


def _set_cached_user(token, user):
    normalized_user = dict(user)
    normalized_user['is_super_admin'] = _is_super_admin(normalized_user)
    with _token_cache_lock:
        _token_cache[token] = {
            'user': normalized_user,
            'expires_at': time.monotonic() + _TOKEN_CACHE_TTL_SECONDS,
        }


def _fetch_user_from_supabase(token):
    last_error = None

    for attempt in range(2):
        supabase = get_supabase_client()
        try:
            user_response = supabase.auth.get_user(token)

            if not user_response or not user_response.user:
                return None

            auth_user = user_response.user
            auth_user_id = str(_read_auth_user_value(auth_user, 'id'))

            user_data = (
                supabase.table('users')
                .select('*')
                .eq('id', auth_user_id)
                .execute()
            )

            if not user_data.data:
                try:
                    return _ensure_public_user_profile(auth_user)
                except Exception as profile_error:
                    print(f"[auth] Unable to auto-create user profile: {profile_error}")
                    return _build_profile_from_auth_user(auth_user)

            return user_data.data[0]
        except (httpx.TimeoutException, httpx.TransportError) as error:
            last_error = error
            reset_supabase_client()
            if attempt == 1:
                raise

    if last_error:
        raise last_error

    return None


def token_required(f):
    """Validate a Supabase bearer token and attach request.user."""

    @wraps(f)
    def decorated(*args, **kwargs):
        if request.method == 'OPTIONS':
            return jsonify({'success': True}), 200

        token = _normalize_bearer_token()
        if not token:
            return jsonify({'error': 'Token is missing'}), 401

        cached_user = _get_cached_user(token)
        if cached_user:
            cached_user['is_super_admin'] = _is_super_admin(cached_user)
            request.user = cached_user
            return f(*args, **kwargs)

        try:
            user = _fetch_user_from_supabase(token)
            if not user:
                return jsonify({'error': 'Invalid token'}), 401

            user['is_super_admin'] = _is_super_admin(user)
            _set_cached_user(token, user)
            request.user = user
            return f(*args, **kwargs)
        except (httpx.TimeoutException, httpx.TransportError) as error:
            print(f"[auth] Supabase verification unavailable: {error}")
            return jsonify({
                'error': 'Auth service unavailable',
                'message': 'Supabase auth verification timed out',
            }), 503
        except Exception as error:
            print(f"ERROR Error en token_required: {error}")
            return jsonify({'error': 'Invalid token', 'message': str(error)}), 401

    return decorated


def super_admin_required(f):
    """Allow access only to the global super admin."""

    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        if not _is_super_admin(request.user):
            return jsonify({
                'error': 'Forbidden',
                'message': 'Only the Super Administrator can perform this action',
            }), 403

        return f(*args, **kwargs)

    return decorated


def admin_required(f):
    """Allow access to global admins or the super admin."""

    @wraps(f)
    @token_required
    def decorated(*args, **kwargs):
        supabase = get_supabase_client()

        if _is_super_admin(request.user):
            return f(*args, **kwargs)

        if not request.user.get('rol_id'):
            return jsonify({
                'error': 'Forbidden',
                'message': 'Administrator permissions required',
            }), 403

        rol_response = (
            supabase.table('roles')
            .select('name')
            .eq('id', request.user['rol_id'])
            .execute()
        )

        if not rol_response.data or rol_response.data[0]['name'] != 'admin':
            return jsonify({
                'error': 'Forbidden',
                'message': 'Administrator permissions required',
            }), 403

        return f(*args, **kwargs)

    return decorated


def empresa_admin_required(company_id_param='company_id', permission_key='manage_company'):
    """Check company-level permissions for a specific company."""

    def decorator(f):
        @wraps(f)
        @token_required
        def decorated(*args, **kwargs):
            permissions = CompanyPermissionService(get_supabase_client())

            if _is_super_admin(request.user):
                return f(*args, **kwargs)

            company_id = kwargs.get(company_id_param)

            if not company_id:
                data = request.get_json(silent=True)
                company_id = data.get('company_id') if data else None

            if not company_id:
                return jsonify({
                    'error': 'Bad Request',
                    'message': 'company_id is required',
                }), 400

            try:
                permissions.ensure_permission(
                    request.user,
                    int(company_id),
                    permission_key,
                    'You do not have permission in this company',
                )

                request.company_id = int(company_id)
                return f(*args, **kwargs)
            except PermissionError as error:
                return jsonify({
                    'error': 'Forbidden',
                    'message': str(error),
                }), 403
            except Exception as error:
                print(f"ERROR Error checking company admin: {error}")
                return jsonify({
                    'error': 'Error checking permissions',
                    'message': str(error),
                }), 500

        return decorated

    return decorator


def company_member_required(company_id_param='company_id'):
    """Check whether the current user belongs to a company."""

    def decorator(f):
        @wraps(f)
        @token_required
        def decorated(*args, **kwargs):
            supabase = get_supabase_client()

            if _is_super_admin(request.user):
                return f(*args, **kwargs)

            company_id = kwargs.get(company_id_param)

            if not company_id:
                data = request.get_json(silent=True)
                company_id = data.get('company_id') if data else None

            if not company_id:
                return jsonify({
                    'error': 'Bad Request',
                    'message': 'company_id is required',
                }), 400

            try:
                result = (
                    supabase.table('company_users')
                    .select('company_role')
                    .eq('user_id', request.user['id'])
                    .eq('company_id', int(company_id))
                    .execute()
                )

                if not result.data:
                    return jsonify({
                        'error': 'Forbidden',
                        'message': 'You are not a member of this company',
                    }), 403

                request.company_id = int(company_id)
                request.company_role = result.data[0]['company_role']
                return f(*args, **kwargs)
            except Exception as error:
                print(f"ERROR Error checking membership: {error}")
                return jsonify({
                    'error': 'Error checking permissions',
                    'message': str(error),
                }), 500

        return decorated

    return decorator


def get_user_companies(user_id):
    """Return all companies for a user."""

    try:
        supabase = get_supabase_client()
        result = (
            supabase.table('company_users')
            .select('company_id, company_role, is_owner, companies(*)')
            .eq('user_id', user_id)
            .execute()
        )
        return result.data or []
    except Exception as error:
        print(f"ERROR Error getting user companies: {error}")
        return []


def user_has_role_in_company(user_id, company_id, allowed_roles):
    """Check whether a user has one of the allowed roles in a company."""

    try:
        supabase = get_supabase_client()
        result = (
            supabase.table('company_users')
            .select('company_role')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )

        if not result.data:
            return False

        return result.data[0]['company_role'] in allowed_roles
    except Exception as error:
        print(f"ERROR Error checking role: {error}")
        return False

