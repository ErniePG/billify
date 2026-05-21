"""
Official settings service.
"""

from __future__ import annotations

import json
import os
import re
from datetime import datetime
from typing import Any

from postgrest.exceptions import APIError

from app.core.supabase import get_supabase_client
from app.models.CompanySetting import CompanySetting
from app.models.UserPreference import UserPreference
from app.services.AuditService import AuditService
from app.utils.billing_profiles import (
    ALLOWED_CURRENCIES,
    normalize_currency,
    normalize_exchange_rates,
    normalize_supported_currencies,
)
from app.utils.company_permissions import build_default_permission_overrides, normalize_permission_overrides
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions
from app.utils.invoice_terms import InvoiceOverduePolicies, normalize_overdue_policy
from app.utils.validators import EMAIL_VALIDATION_MESSAGE, validate_email as validate_email_address

STRIPE_DESCRIPTOR_PATTERN = re.compile(r'[^A-Za-z0-9 .-]+')
ALLOWED_ITBIS_RATES = {16.0, 18.0}


def _is_missing_relation(error: Exception, relation_name: str) -> bool:
    """
    Detecta tablas faltantes para poder degradar con defaults.
    """
    message = str(error).lower()
    return relation_name.lower() in message and ('does not exist' in message or 'relation' in message)


def _is_incomplete_company_settings_schema(error: Exception) -> bool:
    message = str(error).lower()
    return 'company_settings' in message and (
        'column' in message
        or 'schema cache' in message
        or 'does not exist' in message
        or 'relation' in message
    )


class SettingsAccessService:
    """
    Gestiona acceso a configuracion por empresa.
    """

    def __init__(self, supabase: Any) -> None:
        self.supabase = supabase
        self.permissions = CompanyPermissionService(supabase)

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        return self.permissions.ensure_company_access(user, company_id)

    def ensure_company_write_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_settings',
            'You do not have permission to update company settings',
        )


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
        'default_retention_rate': 0.0,
        'allow_tax_exempt_customers': True,
        'supported_currencies': ['RD$'],
        'exchange_rates': {},
        'permission_overrides': build_default_permission_overrides(),
        'payment_terms_days': 30,
        'default_overdue_policy': InvoiceOverduePolicies.MARK_OVERDUE,
        'default_invoice_notes': '',
        'invoice_footer': 'Gracias por confiar en Billify.',
        'email_reply_to': '',
        'email_cc': '',
        'email_signature': '',
        'auto_send_invoice': False,
        'attach_pdf_to_email': True,
        'send_payment_receipt': True,
        'invoice_email_subject_template': 'Factura {{invoice_number}} - {{company_name}}',
        'invoice_email_message_template': (
            'Hola {{customer_name}},\n\n'
            'Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} '
            'por un total de {{total}}.\n\n'
            'Fecha de vencimiento: {{due_date}}.\n\n'
            'Gracias por tu confianza.'
        ),
        'payment_receipt_subject_template': 'Recibo de pago - Factura {{invoice_number}}',
        'payment_receipt_message_template': (
            'Hola {{customer_name}},\n\n'
            'Confirmamos un pago de {{amount_paid}} aplicado a la factura '
            '{{invoice_number}} de {{company_name}}.\n\n'
            'Balance pendiente: {{pending_balance}}.\n\n'
            'Gracias por tu pago.'
        ),
        'stripe_enabled': False,
        'stripe_collect_invoice_payments': False,
        'stripe_statement_descriptor': '',
    }

    TEMPLATE_FIELDS = (
        'default_invoice_notes',
        'invoice_footer',
        'email_signature',
        'invoice_email_subject_template',
        'invoice_email_message_template',
        'payment_receipt_subject_template',
        'payment_receipt_message_template',
    )

    ALLOWED_THEMES = {'light', 'system'}
    ALLOWED_DENSITIES = {'comfortable', 'compact'}
    ALLOWED_DATE_FORMATS = {'dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd'}
    ALLOWED_CURRENCIES = set(ALLOWED_CURRENCIES)

    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.access = SettingsAccessService(self.supabase)
        self.user_preferences = UserPreference()
        self.company_settings = CompanySetting()
        self.audit_service = AuditService()

    @staticmethod
    def _merge_with_defaults(defaults: dict[str, Any], stored: dict[str, Any] | None) -> dict[str, Any]:
        merged = dict(defaults)
        for key, value in (stored or {}).items():
            if value is not None:
                merged[key] = value
        return merged

    @staticmethod
    def _normalize_text(value: Any) -> str:
        if value is None:
            return ''
        return str(value).strip()

    def _validate_email(self, value: str, field_name: str) -> str:
        if not value:
            return ''
        normalized_value = value.strip()
        if not validate_email_address(normalized_value):
            raise ValueError(f'{field_name}: {EMAIL_VALIDATION_MESSAGE}')
        return normalized_value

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
            currency = normalize_currency(validated['currency'], self.COMPANY_DEFAULTS['currency'])
            if currency not in self.ALLOWED_CURRENCIES:
                raise ValueError('currency is invalid')
            validated['currency'] = currency

        if 'tax_rate' in validated:
            tax_rate = float(validated['tax_rate'])
            if tax_rate not in ALLOWED_ITBIS_RATES:
                raise ValueError('tax_rate must be 16 or 18')
            validated['tax_rate'] = round(tax_rate, 2)

        if 'default_retention_rate' in validated:
            retention_rate = float(validated['default_retention_rate'])
            if retention_rate < 0 or retention_rate > 100:
                raise ValueError('default_retention_rate must be between 0 and 100')
            validated['default_retention_rate'] = round(retention_rate, 2)

        if 'allow_tax_exempt_customers' in validated:
            validated['allow_tax_exempt_customers'] = bool(validated['allow_tax_exempt_customers'])

        base_currency = validated.get('currency', self.COMPANY_DEFAULTS['currency'])
        if 'supported_currencies' in validated:
            validated['supported_currencies'] = normalize_supported_currencies(
                validated['supported_currencies'],
                base_currency,
            )

        supported_currencies = validated.get(
            'supported_currencies',
            self.COMPANY_DEFAULTS['supported_currencies'],
        )
        if 'exchange_rates' in validated:
            validated['exchange_rates'] = normalize_exchange_rates(
                validated['exchange_rates'],
                base_currency,
                supported_currencies,
            )

        if 'permission_overrides' in validated:
            validated['permission_overrides'] = normalize_permission_overrides(validated['permission_overrides'])

        if 'payment_terms_days' in validated:
            payment_terms_days = int(validated['payment_terms_days'])
            if payment_terms_days < 0 or payment_terms_days > 365:
                raise ValueError('payment_terms_days must be between 0 and 365')
            validated['payment_terms_days'] = payment_terms_days

        if 'default_overdue_policy' in validated:
            validated['default_overdue_policy'] = normalize_overdue_policy(
                validated['default_overdue_policy'],
                self.COMPANY_DEFAULTS['default_overdue_policy'],
            )

        if 'email_reply_to' in validated:
            validated['email_reply_to'] = self._validate_email(validated['email_reply_to'], 'email_reply_to')

        if 'email_cc' in validated:
            validated['email_cc'] = self._validate_email(validated['email_cc'], 'email_cc')

        for key in self.TEMPLATE_FIELDS:
            if key in validated:
                validated[key] = self._normalize_text(validated[key])

        for key in ('auto_send_invoice', 'attach_pdf_to_email', 'send_payment_receipt'):
            if key in validated:
                validated[key] = bool(validated[key])

        for key in ('stripe_enabled', 'stripe_collect_invoice_payments'):
            if key in validated:
                validated[key] = bool(validated[key])

        if 'stripe_statement_descriptor' in validated:
            descriptor = self._normalize_text(validated['stripe_statement_descriptor'])
            descriptor = STRIPE_DESCRIPTOR_PATTERN.sub('', descriptor)[:22]
            validated['stripe_statement_descriptor'] = descriptor

        return validated

    def _get_user_preferences(self, user_id: str) -> tuple[dict[str, Any], bool]:
        try:
            stored = self.user_preferences.get_by_user_id(user_id) or {}
            return self._merge_with_defaults(self.USER_DEFAULTS, stored), True
        except APIError as error:
            if _is_missing_relation(error, 'user_preferences'):
                return dict(self.USER_DEFAULTS), False
            raise

    def _get_company_settings(self, company_id: int | None) -> tuple[dict[str, Any], bool]:
        if not company_id:
            return dict(self.COMPANY_DEFAULTS), True

        try:
            stored = self.company_settings.get_by_company_id(company_id) or {}
            return self._merge_with_defaults(self.COMPANY_DEFAULTS, stored), True
        except APIError as error:
            if _is_incomplete_company_settings_schema(error):
                return dict(self.COMPANY_DEFAULTS), False
            raise

    def _build_runtime_meta(self) -> dict[str, Any]:
        return {
            'stripe_secret_configured': bool(os.getenv('STRIPE_SECRET_KEY')),
            'stripe_webhook_configured': bool(os.getenv('STRIPE_WEBHOOK_SECRET')),
        }

    def _safe_list_by_field(self, table_name: str, field_name: str, field_value: Any, select: str = '*') -> list[dict[str, Any]]:
        try:
            result = self.supabase.table(table_name).select(select).eq(field_name, field_value).execute()
            return result.data or []
        except APIError as error:
            if _is_missing_relation(error, table_name):
                return []
            raise

    def _safe_list_in(self, table_name: str, field_name: str, ids: list[Any], select: str = '*') -> list[dict[str, Any]]:
        clean_ids = [value for value in ids if value not in (None, '')]
        if not clean_ids:
            return []

        try:
            result = self.supabase.table(table_name).select(select).in_(field_name, clean_ids).execute()
            return result.data or []
        except APIError as error:
            if _is_missing_relation(error, table_name):
                return []
            raise

    @staticmethod
    def _build_backup_filename(company_name: str, company_id: int) -> str:
        safe_name = re.sub(r'[^A-Za-z0-9_-]+', '-', str(company_name or '').strip()).strip('-').lower() or f'company-{company_id}'
        return f'billify-backup-{safe_name}-{datetime.utcnow().strftime("%Y%m%d-%H%M%S")}.json'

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
                **self._build_runtime_meta(),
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
                self.audit_service.log_event(
                    user_id=user['id'],
                    action=AuditActions.SYSTEM_EVENT,
                    description='User preferences updated',
                    company_id=company_id,
                    module='user_preferences',
                    record_id=user['id'],
                    new_data=user_payload,
                )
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
                previous_company_settings, _ = self._get_company_settings(company_id)
                self.company_settings.upsert_settings(company_id, company_payload)
                self.audit_service.log_event(
                    user_id=user['id'],
                    action=AuditActions.EDIT,
                    description='Company settings updated',
                    company_id=company_id,
                    module='settings',
                    record_id=company_id,
                    previous_data=previous_company_settings,
                    new_data=company_payload,
                )
            except APIError as error:
                if _is_incomplete_company_settings_schema(error):
                    company_persisted = False
                else:
                    raise

        current = self.get_preferences(user, company_id)
        current['meta']['user_persisted'] = current['meta']['user_persisted'] and user_persisted
        current['meta']['company_persisted'] = current['meta']['company_persisted'] and company_persisted
        return current

    def export_company_backup(self, user: dict[str, Any], company_id: int) -> tuple[bytes, str]:
        """
        Genera un respaldo JSON integral del tenant activo.
        """
        self.access.ensure_company_write_access(user, company_id)

        company_result = self.supabase.table('companies').select('*').eq('id', company_id).single().execute()
        company = company_result.data
        if not company:
            raise ValueError('Company not found')

        members = self._safe_list_by_field(
            'company_users',
            'company_id',
            company_id,
            select='user_id, company_id, company_role, is_owner, created_at, users(id, email, first_name, last_name, avatar_url, is_active)',
        )
        branches = self._safe_list_by_field('branches', 'company_id', company_id)
        branch_ids = [branch.get('id') for branch in branches]
        invoice_sequences = self._safe_list_in('invoice_sequences', 'branch_id', branch_ids)
        customers = self._safe_list_by_field('customers', 'company_id', company_id)
        products = self._safe_list_by_field('products', 'company_id', company_id)
        invoices = self._safe_list_by_field('invoices', 'company_id', company_id)
        invoice_ids = [invoice.get('id') for invoice in invoices]
        invoice_items = self._safe_list_in('invoice_items', 'invoice_id', invoice_ids)
        credit_notes = self._safe_list_in('credit_notes', 'invoice_id', invoice_ids)
        payments = self._safe_list_by_field('payments', 'company_id', company_id)
        reports = self._safe_list_by_field('generated_reports', 'company_id', company_id)
        audit_history = self._safe_list_in('invoice_audit', 'invoice_id', invoice_ids)
        company_settings, _ = self._get_company_settings(company_id)

        backup_payload = {
            'meta': {
                'generated_at': datetime.utcnow().isoformat() + 'Z',
                'generated_by_user_id': user['id'],
                'company_id': company_id,
                'company_name': company.get('legal_name') or company.get('trade_name') or f'Company {company_id}',
                'schema_version': 'billify-backup-v1',
            },
            'company': company,
            'company_settings': company_settings,
            'members': members,
            'branches': branches,
            'invoice_sequences': invoice_sequences,
            'customers': customers,
            'products': products,
            'invoices': invoices,
            'invoice_items': invoice_items,
            'credit_notes': credit_notes,
            'payments': payments,
            'generated_reports': reports,
            'invoice_audit': audit_history,
            'summary': {
                'members': len(members),
                'branches': len(branches),
                'invoice_sequences': len(invoice_sequences),
                'customers': len(customers),
                'products': len(products),
                'invoices': len(invoices),
                'invoice_items': len(invoice_items),
                'credit_notes': len(credit_notes),
                'payments': len(payments),
                'generated_reports': len(reports),
                'invoice_audit': len(audit_history),
            },
        }

        self.audit_service.log_event(
            user_id=user['id'],
            action=AuditActions.SYSTEM_EVENT,
            description='Company backup exported',
            company_id=company_id,
            module='settings',
            record_id=company_id,
            new_data={'export_type': 'tenant_backup', 'company_id': company_id},
        )

        return (
            json.dumps(backup_payload, ensure_ascii=False, indent=2, default=str).encode('utf-8'),
            self._build_backup_filename(backup_payload['meta']['company_name'], company_id),
        )
