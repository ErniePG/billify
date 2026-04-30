"""
Stripe aplicado al cobro online de facturas Billify.
"""

from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Any
from urllib.parse import urlencode

from app.core.supabase import get_supabase_client
from app.models.CompanySetting import CompanySetting
from app.models.Payment import Payment
from app.services.AuditService import AuditService
from app.services.PaymentService import PaymentService
from app.services.stripe_gateway import (
    StripeConfigurationError,
    StripeGateway,
    StripeGatewayError,
    StripeSignatureError,
)
from app.utils.constants import InvoiceStatus, PaymentMethods
from app.utils.invoice_verification import build_invoice_verification_code, build_invoice_verification_url

TWO_DECIMALS = Decimal('0.01')
STRIPE_CHECKOUT_SESSION_PLACEHOLDER = '{CHECKOUT_SESSION_ID}'
CURRENCY_TO_STRIPE = {
    'RD$': 'dop',
    'DOP': 'dop',
    'US$': 'usd',
    'USD': 'usd',
    '€': 'eur',
    'EUR': 'eur',
    '€': 'eur',
}


class StripePaymentService:
    """Orquesta Checkout y conciliacion de pagos con Stripe."""

    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.gateway = StripeGateway()
        self.payment_service = PaymentService()
        self.payment_model = Payment()
        self.company_settings = CompanySetting()
        self.audit_service = AuditService()

    def _to_decimal(self, value: Any) -> Decimal:
        return Decimal(str(value or 0)).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)

    def _get_company_settings(self, company_id: int) -> dict[str, Any]:
        defaults = {
            'currency': 'RD$',
            'stripe_enabled': False,
            'stripe_collect_invoice_payments': False,
            'stripe_statement_descriptor': '',
        }
        try:
            stored = self.company_settings.get_by_company_id(company_id) or {}
        except Exception:
            stored = {}
        return {**defaults, **stored}

    def _load_invoice(self, invoice_id: int) -> dict[str, Any]:
        result = (
            self.supabase.table('invoices')
            .select(
                '''
                id, company_id, customer_id, invoice_number,
                total, status, issue_date, due_date, overdue_policy,
                customers:customer_id(id, name, email, is_active),
                companies:company_id(id, legal_name, trade_name)
                '''
            )
            .eq('id', invoice_id)
            .single()
            .execute()
        )

        if not result.data:
            raise ValueError('Invoice not found')

        return result.data

    def _sync_invoice(self, invoice: dict[str, Any]) -> dict[str, Any]:
        invoice_id = int(invoice['id'])
        adjustment_summaries = self.payment_service._get_adjustment_summaries_by_invoice_ids([invoice_id])
        payment_totals = self.payment_model.get_applied_totals_by_invoice_ids([invoice_id])
        invoice_total = self.payment_service._get_effective_invoice_total(invoice, adjustment_summaries)
        total_paid = payment_totals.get(invoice_id, Decimal('0'))
        effective_status = self.payment_service._calculate_invoice_status(
            invoice_total,
            total_paid,
            invoice.get('due_date'),
            invoice.get('overdue_policy'),
        )
        if effective_status != invoice.get('status'):
            self.payment_service._update_invoice_status(invoice_id, effective_status, invoice)
            invoice['status'] = effective_status

        return {
            **invoice,
            'net_total': float(invoice_total),
            'total_paid': float(total_paid),
            'pending_balance': float(max(invoice_total - total_paid, Decimal('0'))),
        }

    def _load_verified_invoice(self, invoice_id: int, verification_code: str) -> tuple[dict[str, Any], dict[str, Any]]:
        invoice = self._sync_invoice(self._load_invoice(invoice_id))
        expected_code = build_invoice_verification_code(invoice)
        if expected_code != str(verification_code or '').strip().upper():
            raise ValueError('Invoice verification code is invalid')

        settings = self._get_company_settings(int(invoice['company_id']))
        return invoice, settings

    def _build_payment_options(self, invoice: dict[str, Any], settings: dict[str, Any]) -> dict[str, Any]:
        pending_balance = self._to_decimal(invoice.get('pending_balance'))
        env_ready = self.gateway.is_configured()
        company_enabled = bool(settings.get('stripe_enabled'))
        checkout_enabled = bool(settings.get('stripe_collect_invoice_payments'))
        payable = invoice.get('status') in InvoiceStatus.PAYABLE and pending_balance > 0
        can_pay_online = env_ready and company_enabled and checkout_enabled and payable

        reason = ''
        if not env_ready:
            reason = 'Stripe aun no esta configurado en el backend.'
        elif not company_enabled:
            reason = 'Stripe esta desactivado para esta empresa.'
        elif not checkout_enabled:
            reason = 'El cobro online de facturas aun no esta activado.'
        elif pending_balance <= 0:
            reason = 'La factura ya no tiene balance pendiente.'
        elif invoice.get('status') not in InvoiceStatus.PAYABLE:
            reason = 'Esta factura no puede recibir pagos online en su estado actual.'

        return {
            'provider': 'stripe',
            'can_pay_online': can_pay_online,
            'env_ready': env_ready,
            'webhook_ready': self.gateway.is_webhook_configured(),
            'company_enabled': company_enabled,
            'checkout_enabled': checkout_enabled,
            'currency': settings.get('currency', 'RD$'),
            'reason': reason,
        }

    def get_public_payment_options(self, invoice_id: int, verification_code: str) -> dict[str, Any]:
        invoice, settings = self._load_verified_invoice(invoice_id, verification_code)
        return self._build_payment_options(invoice, settings)

    def _build_return_url(self, invoice: dict[str, Any], *, payment_state: str, include_session_id: bool) -> str:
        base_url = build_invoice_verification_url(invoice)
        params = {'payment': payment_state}
        if include_session_id:
            params['session_id'] = STRIPE_CHECKOUT_SESSION_PLACEHOLDER
        return f'{base_url}?{urlencode(params, safe="{}")}'

    def _get_stripe_currency(self, company_currency: str) -> str:
        currency = CURRENCY_TO_STRIPE.get(str(company_currency or '').strip())
        if not currency:
            raise ValueError('La moneda de la empresa no es compatible con Stripe Checkout en esta integracion')
        return currency

    def create_public_checkout_session(self, invoice_id: int, verification_code: str) -> dict[str, Any]:
        invoice, settings = self._load_verified_invoice(invoice_id, verification_code)
        options = self._build_payment_options(invoice, settings)
        if not options['can_pay_online']:
            raise ValueError(options['reason'] or 'Online payments are not available for this invoice')

        pending_balance = self._to_decimal(invoice.get('pending_balance'))
        amount_cents = int((pending_balance * 100).to_integral_value(rounding=ROUND_HALF_UP))
        stripe_currency = self._get_stripe_currency(settings.get('currency', 'RD$'))
        customer = invoice.get('customers') or {}
        company = invoice.get('companies') or {}
        descriptor = str(settings.get('stripe_statement_descriptor') or '').strip()

        payload = {
            'mode': 'payment',
            'success_url': self._build_return_url(invoice, payment_state='success', include_session_id=True),
            'cancel_url': self._build_return_url(invoice, payment_state='cancelled', include_session_id=False),
            'client_reference_id': str(invoice['id']),
            'billing_address_collection': 'auto',
            'metadata[invoice_id]': str(invoice['id']),
            'metadata[company_id]': str(invoice['company_id']),
            'metadata[customer_id]': str(invoice.get('customer_id') or ''),
            'metadata[verification_code]': build_invoice_verification_code(invoice),
            'line_items[0][quantity]': '1',
            'line_items[0][price_data][currency]': stripe_currency,
            'line_items[0][price_data][unit_amount]': str(amount_cents),
            'line_items[0][price_data][product_data][name]': f"Factura {invoice['invoice_number']}",
            'line_items[0][price_data][product_data][description]': (
                company.get('trade_name') or company.get('legal_name') or 'Billify'
            ),
            'payment_intent_data[metadata][invoice_id]': str(invoice['id']),
            'payment_intent_data[metadata][company_id]': str(invoice['company_id']),
        }

        if customer.get('email'):
            payload['customer_email'] = str(customer['email']).strip()
            payload['payment_intent_data[receipt_email]'] = str(customer['email']).strip()

        if descriptor:
            payload['payment_intent_data[statement_descriptor]'] = descriptor

        session = self.gateway.create_checkout_session(payload)
        return {
            'checkout_url': session.get('url'),
            'session_id': session.get('id'),
            'expires_at': session.get('expires_at'),
            'payment_options': options,
        }

    def _build_provider_payload(self, session: dict[str, Any]) -> dict[str, Any]:
        return {
            'provider': 'stripe',
            'session_id': session.get('id'),
            'payment_status': session.get('payment_status'),
            'status': session.get('status'),
            'amount_total': session.get('amount_total'),
            'currency': session.get('currency'),
            'payment_intent': session.get('payment_intent'),
            'customer_details': session.get('customer_details') or {},
        }

    def _apply_paid_session(self, session: dict[str, Any]) -> tuple[dict[str, Any] | None, bool]:
        session_id = str(session.get('id') or '').strip()
        payment_intent = str(session.get('payment_intent') or '').strip() or None

        existing = self.payment_model.get_by_external_session_id(session_id)
        if not existing and payment_intent:
            existing = self.payment_model.get_by_external_reference(payment_intent)
        if existing:
            return existing, False

        metadata = session.get('metadata') or {}
        invoice_id = int(metadata.get('invoice_id') or 0)
        if not invoice_id:
            raise ValueError('Stripe session is missing invoice metadata')

        invoice = self._sync_invoice(self._load_invoice(invoice_id))
        amount_paid = self._to_decimal(Decimal(str(session.get('amount_total') or 0)) / Decimal('100'))
        payment_date = datetime.now(timezone.utc).date().isoformat()
        created = session.get('created')
        if created:
            try:
                payment_date = datetime.fromtimestamp(int(created), tz=timezone.utc).date().isoformat()
            except Exception:
                payment_date = datetime.now(timezone.utc).date().isoformat()

        payment = self.payment_model.create_payment(
            {
                'company_id': invoice['company_id'],
                'customer_id': invoice.get('customer_id'),
                'invoice_id': invoice['id'],
                'amount': float(amount_paid),
                'payment_method': PaymentMethods.STRIPE,
                'payment_source': 'stripe',
                'payment_reference': payment_intent or session_id,
                'external_reference': payment_intent or session_id,
                'external_session_id': session_id,
                'payment_date': payment_date,
                'status': Payment.STATUS_APPLIED,
                'notes': 'Pago recibido via Stripe Checkout',
                'provider_payload': self._build_provider_payload(session),
                'created_by': None,
            }
        )
        if not payment:
            raise RuntimeError('No se pudo registrar el pago confirmado por Stripe')

        refreshed = self._sync_invoice(invoice)
        if refreshed.get('customer_id'):
            self.payment_service._refresh_customer_balance(int(refreshed['company_id']), int(refreshed['customer_id']))

        self.audit_service.log(
            invoice_id=invoice_id,
            user_id=None,
            action='pay',
            description=f"Stripe payment of {float(amount_paid):,.2f} applied to {invoice['invoice_number']}",
            new_data={
                'payment_id': payment.get('id'),
                'amount': float(amount_paid),
                'payment_method': PaymentMethods.STRIPE,
                'external_session_id': session_id,
                'external_reference': payment_intent,
            },
        )

        return payment, True

    def get_public_checkout_status(self, invoice_id: int, verification_code: str, session_id: str) -> dict[str, Any]:
        session_id = str(session_id or '').strip()
        if not session_id.startswith('cs_'):
            raise ValueError('Stripe session is invalid')

        invoice, _settings = self._load_verified_invoice(invoice_id, verification_code)
        session = self.gateway.retrieve_checkout_session(session_id)
        metadata = session.get('metadata') or {}
        if str(metadata.get('invoice_id') or '') != str(invoice['id']):
            raise ValueError('This Stripe session does not belong to the requested invoice')

        payment = None
        payment_recorded = False
        if session.get('payment_status') == 'paid':
            payment, payment_recorded = self._apply_paid_session(session)
            invoice, _settings = self._load_verified_invoice(invoice_id, verification_code)

        return {
            'session_id': session.get('id'),
            'status': session.get('status'),
            'payment_status': session.get('payment_status'),
            'payment_recorded': payment_recorded,
            'payment_id': payment.get('id') if payment else None,
            'invoice_status': invoice.get('status'),
            'pending_balance': invoice.get('pending_balance'),
        }

    def handle_webhook(self, payload: str, signature_header: str | None) -> dict[str, Any]:
        event = self.gateway.construct_event(payload, signature_header)
        event_type = str(event.get('type') or '')
        session = ((event.get('data') or {}).get('object')) or {}

        handled = False
        if event_type in {'checkout.session.completed', 'checkout.session.async_payment_succeeded'}:
            if session.get('payment_status') == 'paid':
                self._apply_paid_session(session)
                handled = True

        return {
            'received': True,
            'handled': handled,
            'event_type': event_type,
        }
