"""
Official settings service.
"""

from __future__ import annotations

import re
from typing import Any

from postgrest.exceptions import APIError

from app.core.supabase import get_supabase_client
from app.models.CompanySetting import CompanySetting
from app.models.UserPreference import UserPreference
from app.utils.constants import CompanyRoles

EMAIL_PATTERN = re.compile(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')


def _is_missing_relation(error: Exception, relation_name: str) -> bool:
    """
    Detecta tablas faltantes para poder degradar con defaults.
    """
    message = str(error).lower()
    return relation_name.lower() in message and ('does not exist' in message or 'relation' in message)


class SettingsAccessService:
    """
    Gestiona acceso a configuracion por empresa.
    """

    WRITE_ROLES = CompanyRoles.ADMIN_ROLES

    def __init__(self, supabase: Any) -> None:
        self.supabase = supabase

    def get_membership(self, user_id: str, company_id: int) -> dict[str, Any] | None:
        result = (
            self.supabase.table('company_users')
            .select('id, company_role, is_owner')
            .eq('user_id', user_id)
            .eq('company_id', company_id)
            .execute()
        )
        return result.data[0] if result.data else None

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        if user.get('is_super_admin'):
            return None

        membership = self.get_membership(str(user['id']), company_id)
        if not membership:
            raise PermissionError('You do not have access to this company')
        return membership

    def ensure_company_write_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        membership = self.ensure_company_access(user, company_id)

        if user.get('is_super_admin'):
            return membership

        role = CompanyRoles.OWNER if membership and membership.get('is_owner') else (membership or {}).get('company_role')
        if not membership or role not in self.WRITE_ROLES:
            raise PermissionError('You do not have permission to update company settings')

        return membership


class SettingsService:
    """
    Orquesta la configuracion personal y operativa.
    """

    USER_DEFAULTS = {
        'theme': 'light',
        'density': 'comfortable',
        'language': 'es-DO',
        'date_format': 'dd/mm/yyyy',
        'sidebar_collapsed': False,
        'reduce_motion': False,
        'show_dashboard_totals': True,
        'email_notifications': True,
        'invoice_notifications': True,
        'payment_notifications': True,
        'report_notifications': True,
        'marketing_notifications': False,
    }

    COMPANY_DEFAULTS = {
        'currency': 'RD$',
        'tax_rate': 18.0,
        'payment_terms_days': 30,
        'default_invoice_notes': '',
        'invoice_footer': 'Gracias por confiar en Billify.',
        'email_reply_to': '',
        'email_cc': '',
        'email_signature': '',
        'auto_send_invoice': False,
        'attach_pdf_to_email': True,
        'send_payment_receipt': True,
    }

    ALLOWED_THEMES = {'light', 'system'}
    ALLOWED_DENSITIES = {'comfortable', 'compact'}
    ALLOWED_DATE_FORMATS = {'dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd'}
    ALLOWED_CURRENCIES = {'RD$', 'US$', '€'}
    CURRENCY_ALIASES = {
        'RD$': 'RD$',
        'DOP': 'RD$',
        'US$': 'US$',
        'USD': 'US$',
        '$ USD': 'US$',
        '€': '€',
        'EUR': '€',
    }

    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.access = SettingsAccessService(self.supabase)
        self.user_preferences = UserPreference()
        self.company_settings = CompanySetting()

    def _validate_email(self, value: str, field_name: str) -> str:
        if not value:
            return ''
        if not EMAIL_PATTERN.match(value.strip()):
            raise ValueError(f'{field_name} must be a valid email address')
        return value.strip()

    def _validate_user_preferences(self, data: dict[str, Any]) -> dict[str, Any]:
        validated = dict(data)

        if 'theme' in validated and validated['theme'] not in self.ALLOWED_THEMES:
            raise ValueError('theme is invalid')
        if 'density' in validated and validated['density'] not in self.ALLOWED_DENSITIES:
            raise ValueError('density is invalid')
        if 'date_format' in validated and validated['date_format'] not in self.ALLOWED_DATE_FORMATS:
            raise ValueError('date_format is invalid')

        for key in (
            'sidebar_collapsed',
            'reduce_motion',
            'show_dashboard_totals',
            'email_notifications',
            'invoice_notifications',
            'payment_notifications',
            'report_notifications',
            'marketing_notifications',
        ):
            if key in validated:
                validated[key] = bool(validated[key])

        return validated

    def _validate_company_settings(self, data: dict[str, Any]) -> dict[str, Any]:
        validated = dict(data)

        if 'currency' in validated:
            currency = self.CURRENCY_ALIASES.get(str(validated['currency']).strip(), str(validated['currency']).strip())
            if currency not in self.ALLOWED_CURRENCIES:
                raise ValueError('currency is invalid')
            validated['currency'] = currency

        if 'tax_rate' in validated:
            tax_rate = float(validated['tax_rate'])
            if tax_rate < 0 or tax_rate > 100:
                raise ValueError('tax_rate must be between 0 and 100')
            validated['tax_rate'] = round(tax_rate, 2)

        if 'payment_terms_days' in validated:
            payment_terms_days = int(validated['payment_terms_days'])
            if payment_terms_days < 0 or payment_terms_days > 365:
                raise ValueError('payment_terms_days must be between 0 and 365')
            validated['payment_terms_days'] = payment_terms_days

        if 'email_reply_to' in validated:
            validated['email_reply_to'] = self._validate_email(validated['email_reply_to'], 'email_reply_to')

        if 'email_cc' in validated:
            validated['email_cc'] = self._validate_email(validated['email_cc'], 'email_cc')

        for key in ('auto_send_invoice', 'attach_pdf_to_email', 'send_payment_receipt'):
            if key in validated:
                validated[key] = bool(validated[key])

        return validated

    def _get_user_preferences(self, user_id: str) -> tuple[dict[str, Any], bool]:
        try:
            stored = self.user_preferences.get_by_user_id(user_id) or {}
            return {**self.USER_DEFAULTS, **stored}, True
        except APIError as error:
            if _is_missing_relation(error, 'user_preferences'):
                return dict(self.USER_DEFAULTS), False
            raise

    def _get_company_settings(self, company_id: int | None) -> tuple[dict[str, Any], bool]:
        if not company_id:
            return dict(self.COMPANY_DEFAULTS), True

        try:
            stored = self.company_settings.get_by_company_id(company_id) or {}
            return {**self.COMPANY_DEFAULTS, **stored}, True
        except APIError as error:
            if _is_missing_relation(error, 'company_settings'):
                return dict(self.COMPANY_DEFAULTS), False
            raise

    def get_preferences(self, user: dict[str, Any], company_id: int | None = None) -> dict[str, Any]:
        """
        Retorna configuracion personal y, si aplica, operativa.
        """
        if company_id:
            self.access.ensure_company_access(user, company_id)

        user_preferences, user_persisted = self._get_user_preferences(str(user['id']))
        company_settings, company_persisted = self._get_company_settings(company_id)

        return {
            'user_preferences': user_preferences,
            'company_settings': company_settings,
            'meta': {
                'user_persisted': user_persisted,
                'company_persisted': company_persisted,
            },
        }

    def update_preferences(self, user: dict[str, Any], payload: dict[str, Any] | None) -> dict[str, Any]:
        """
        Actualiza configuracion personal y/o operativa.
        """
        if not payload:
            raise ValueError('Request body is required')

        company_id = payload.get('company_id')
        if company_id not in (None, ''):
            company_id = int(company_id)

        user_payload = self._validate_user_preferences(payload.get('user_preferences') or {})
        company_payload = self._validate_company_settings(payload.get('company_settings') or {})

        user_persisted = True
        company_persisted = True

        if user_payload:
            try:
                self.user_preferences.upsert_preferences(str(user['id']), user_payload)
            except APIError as error:
                if _is_missing_relation(error, 'user_preferences'):
                    user_persisted = False
                else:
                    raise

        if company_payload:
            if not company_id:
                raise ValueError('company_id is required to update company_settings')
            self.access.ensure_company_write_access(user, company_id)
            try:
                self.company_settings.upsert_settings(company_id, company_payload)
            except APIError as error:
                if _is_missing_relation(error, 'company_settings'):
                    company_persisted = False
                else:
                    raise

        current = self.get_preferences(user, company_id)
        current['meta']['user_persisted'] = current['meta']['user_persisted'] and user_persisted
        current['meta']['company_persisted'] = current['meta']['company_persisted'] and company_persisted
        return current
