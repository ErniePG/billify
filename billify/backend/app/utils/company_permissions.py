"""
Shared company permission matrix with optional company-level overrides.
"""

from __future__ import annotations

import json
from typing import Any

from app.core.supabase import get_supabase_client
from app.models.CompanySetting import CompanySetting
from app.utils.constants import CompanyRoles

ALL_COMPANY_ROLES = list(CompanyRoles.ALL)

DEFAULT_MODULE_RULES = {
    'dashboard': ALL_COMPANY_ROLES,
    'facturas': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'pagos': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
    ],
    'clientes': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'productos': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'reportes': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
    ],
    'empresas': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
    ],
    'configuracion': ALL_COMPANY_ROLES,
    'usuarios': [],
}

DEFAULT_PERMISSION_RULES = {
    'manage_company': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
    'manage_members': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
    'manage_branches': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
    'manage_settings': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
    'view_reports': [CompanyRoles.OWNER, CompanyRoles.ADMIN, CompanyRoles.CONTADOR],
    'manage_reports': [CompanyRoles.OWNER, CompanyRoles.ADMIN, CompanyRoles.CONTADOR],
    'view_payments': [CompanyRoles.OWNER, CompanyRoles.ADMIN, CompanyRoles.CONTADOR, CompanyRoles.CAJERO],
    'manage_payments': [CompanyRoles.OWNER, CompanyRoles.ADMIN, CompanyRoles.CONTADOR, CompanyRoles.CAJERO],
    'view_invoices': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'create_invoice': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'manage_credit_notes': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
    ],
    'void_invoice': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
    'view_customers': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'manage_customers': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'view_products': [
        CompanyRoles.OWNER,
        CompanyRoles.ADMIN,
        CompanyRoles.CONTADOR,
        CompanyRoles.CAJERO,
        CompanyRoles.VENDEDOR,
    ],
    'manage_products': [CompanyRoles.OWNER, CompanyRoles.ADMIN],
}


def _parse_json_if_needed(value: Any) -> Any:
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return value
    return value


def _normalize_role(role: Any) -> str | None:
    candidate = str(role or '').strip().lower()
    return candidate if candidate in CompanyRoles.ALL else None


def _normalize_role_list(value: Any, fallback: list[str]) -> list[str]:
    parsed = _parse_json_if_needed(value)

    if isinstance(parsed, (list, tuple, set)):
        raw_roles = list(parsed)
    elif parsed in (None, ''):
        raw_roles = fallback
    else:
        raw_roles = [parsed]

    normalized: list[str] = []
    for raw_role in raw_roles:
        role = _normalize_role(raw_role)
        if role and role not in normalized:
            normalized.append(role)

    return normalized if normalized else list(fallback)


def build_default_permission_overrides() -> dict[str, dict[str, list[str]]]:
    return {
        'modules': {key: list(value) for key, value in DEFAULT_MODULE_RULES.items()},
        'permissions': {key: list(value) for key, value in DEFAULT_PERMISSION_RULES.items()},
    }


def normalize_permission_overrides(raw_value: Any) -> dict[str, dict[str, list[str]]]:
    normalized = build_default_permission_overrides()
    parsed = _parse_json_if_needed(raw_value)
    if not isinstance(parsed, dict):
        return normalized

    for key, fallback in DEFAULT_MODULE_RULES.items():
        candidate = (parsed.get('modules') or {}).get(key)
        if candidate is not None:
            normalized['modules'][key] = _normalize_role_list(candidate, fallback)

    for key, fallback in DEFAULT_PERMISSION_RULES.items():
        candidate = (parsed.get('permissions') or {}).get(key)
        if candidate is not None:
            normalized['permissions'][key] = _normalize_role_list(candidate, fallback)

    return normalized


class CompanyPermissionService:
    """
    Resolves company membership and role-based permissions with overrides.
    """

    def __init__(self, supabase: Any | None = None) -> None:
        self.supabase = supabase or get_supabase_client()
        self.company_setting_model = CompanySetting()

    def get_membership(self, user_id: str, company_id: int) -> dict[str, Any] | None:
        result = (
            self.supabase.table('company_users')
            .select('id, company_role, is_owner')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        return result.data[0] if result.data else None

    @staticmethod
    def resolve_role(membership: dict[str, Any] | None) -> str | None:
        if not membership:
            return None
        if membership.get('is_owner'):
            return CompanyRoles.OWNER
        return _normalize_role(membership.get('company_role'))

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        if user.get('is_super_admin'):
            return None

        membership = self.get_membership(str(user['id']), company_id)
        if not membership:
            raise PermissionError('You do not have access to this company')
        return membership

    def get_permission_overrides(self, company_id: int | None) -> dict[str, dict[str, list[str]]]:
        if not company_id:
            return build_default_permission_overrides()

        try:
            settings = self.company_setting_model.get_by_company_id(company_id) or {}
        except Exception:
            settings = {}

        return normalize_permission_overrides(settings.get('permission_overrides'))

    def can_access_module(self, user: dict[str, Any], company_id: int, module_key: str) -> bool:
        if user.get('is_super_admin'):
            return True

        membership = self.ensure_company_access(user, company_id)
        role = self.resolve_role(membership)
        allowed_roles = self.get_permission_overrides(company_id)['modules'].get(module_key, [])
        return bool(role and role in allowed_roles)

    def can(self, user: dict[str, Any], company_id: int, permission_key: str) -> bool:
        if user.get('is_super_admin'):
            return True

        membership = self.ensure_company_access(user, company_id)
        role = self.resolve_role(membership)
        allowed_roles = self.get_permission_overrides(company_id)['permissions'].get(permission_key, [])
        return bool(role and role in allowed_roles)

    def ensure_permission(
        self,
        user: dict[str, Any],
        company_id: int,
        permission_key: str,
        message: str,
    ) -> dict[str, Any] | None:
        membership = self.ensure_company_access(user, company_id)

        if user.get('is_super_admin'):
            return membership

        role = self.resolve_role(membership)
        allowed_roles = self.get_permission_overrides(company_id)['permissions'].get(permission_key, [])
        if not role or role not in allowed_roles:
            raise PermissionError(message)

        return membership
