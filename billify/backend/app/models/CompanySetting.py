"""
Company setting model.
"""

from __future__ import annotations

from typing import Any

from app.models.BaseModel import BaseModel


class CompanySetting(BaseModel):
    """
    Modelo oficial para la tabla company_settings.
    """

    TABLE_NAME = 'company_settings'

    ALLOWED_FIELDS = [
        'currency',
        'tax_rate',
        'default_retention_rate',
        'allow_tax_exempt_customers',
        'supported_currencies',
        'exchange_rates',
        'permission_overrides',
        'payment_terms_days',
        'default_overdue_policy',
        'default_invoice_notes',
        'invoice_footer',
        'email_reply_to',
        'email_cc',
        'email_signature',
        'auto_send_invoice',
        'attach_pdf_to_email',
        'send_payment_receipt',
        'invoice_email_subject_template',
        'invoice_email_message_template',
        'payment_receipt_subject_template',
        'payment_receipt_message_template',
        'stripe_enabled',
        'stripe_collect_invoice_payments',
        'stripe_statement_descriptor',
    ]

    def get_by_company_id(self, company_id: int) -> dict[str, Any] | None:
        """
        Obtiene la configuracion operativa de una empresa.
        """
        result = (
            self._table()
            .select('*')
            .eq('company_id', company_id)
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    def upsert_settings(self, company_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
        """
        Inserta o actualiza configuracion por empresa.
        """
        payload = {'company_id': company_id, **self._filter_allowed_fields(data, self.ALLOWED_FIELDS)}
        result = self._table().upsert(payload, on_conflict='company_id').execute()
        return result.data[0] if result.data else self.get_by_company_id(company_id)
