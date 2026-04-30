"""
Official payment service.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from postgrest.exceptions import APIError

from app.core.supabase import get_supabase_client
from app.models.CompanySetting import CompanySetting
from app.models.Payment import Payment
from app.services.AuditService import AuditService
from app.services.EmailService import EmailService
from app.utils.adjustment_notes import empty_adjustment_summary, summarize_adjustment_notes
from app.utils.billing_profiles import convert_to_base, normalize_currency, normalize_exchange_rates
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions, InvoiceStatus, PaymentMethods
from app.utils.invoice_terms import (
    AUTO_CANCEL_REASON,
    InvoiceOverduePolicies,
    resolve_invoice_status,
)

TWO_DECIMALS = Decimal('0.01')


def _to_decimal(value: Any) -> Decimal:
    """
    Convierte cualquier valor numerico a Decimal seguro.
    """
    return Decimal(str(value or 0))


def _quantize(value: Any) -> Decimal:
    """
    Normaliza montos monetarios a dos decimales.
    """
    return _to_decimal(value).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)


@dataclass(slots=True)
class PaymentFilters:
    """
    Filtros soportados por el listado de pagos.
    """

    company_id: int | None = None
    invoice_id: int | None = None
    customer_id: int | None = None
    payment_method: str | None = None
    status: str | None = None
    date_from: str | None = None
    date_to: str | None = None
    search: str | None = None

    def to_model_filters(self) -> dict[str, Any]:
        """
        Convierte la instancia a un dict limpio para el modelo.
        """
        filters: dict[str, Any] = {}

        if self.invoice_id:
            filters['invoice_id'] = self.invoice_id
        if self.customer_id:
            filters['customer_id'] = self.customer_id
        if self.payment_method:
            filters['payment_method'] = self.payment_method
        if self.status:
            filters['status'] = self.status
        if self.date_from:
            filters['date_from'] = self.date_from
        if self.date_to:
            filters['date_to'] = self.date_to
        if self.search:
            filters['search'] = self.search

        return filters


@dataclass(slots=True)
class PaymentCreatePayload:
    """
    Datos validados para crear un pago.
    """

    company_id: int
    invoice_id: int
    customer_id: int | None
    amount: Decimal
    payment_method: str
    payment_reference: str | None
    payment_date: str
    notes: str | None


@dataclass(slots=True)
class PaymentRequestContext:
    """
    Metadatos utiles para auditoria.
    """

    ip_address: str = ''
    user_agent: str = ''


class PaymentValidationService:
    """
    Centraliza validaciones y normalizacion de entradas.
    """

    @staticmethod
    def _parse_positive_int(value: Any, field_name: str) -> int:
        try:
            parsed = int(value)
        except (TypeError, ValueError):
            raise ValueError(f'{field_name} must be a valid integer') from None

        if parsed <= 0:
            raise ValueError(f'{field_name} must be greater than 0')

        return parsed

    @staticmethod
    def _parse_optional_positive_int(value: Any, field_name: str) -> int | None:
        if value in (None, ''):
            return None
        return PaymentValidationService._parse_positive_int(value, field_name)

    @staticmethod
    def _normalize_text(value: Any) -> str | None:
        if value is None:
            return None
        text = str(value).strip()
        return text or None

    @staticmethod
    def _parse_amount(value: Any) -> Decimal:
        try:
            amount = _to_decimal(value)
        except Exception:
            raise ValueError('amount must be a valid number') from None

        if amount <= 0:
            raise ValueError('amount must be greater than 0')

        return _quantize(amount)

    @staticmethod
    def _validate_iso_date(value: Any, field_name: str) -> str:
        text = str(value or '').strip()
        if not text:
            raise ValueError(f'{field_name} is required')

        try:
            datetime.strptime(text, '%Y-%m-%d')
        except ValueError:
            raise ValueError(f'{field_name} must use YYYY-MM-DD format') from None

        return text

    def build_filters(self, raw_filters: dict[str, Any]) -> PaymentFilters:
        """
        Convierte query params en filtros validados.
        """
        payment_method = self._normalize_text(raw_filters.get('payment_method'))
        if payment_method and payment_method not in PaymentMethods.ALL:
            raise ValueError(f'Invalid payment_method. Valid values: {", ".join(PaymentMethods.ALL)}')

        status = self._normalize_text(raw_filters.get('status'))
        if status and status not in [Payment.STATUS_APPLIED, Payment.STATUS_CANCELLED]:
            raise ValueError('Invalid payment status')

        date_from = self._normalize_text(raw_filters.get('date_from'))
        if date_from:
            date_from = self._validate_iso_date(date_from, 'date_from')

        date_to = self._normalize_text(raw_filters.get('date_to'))
        if date_to:
            date_to = self._validate_iso_date(date_to, 'date_to')

        return PaymentFilters(
            company_id=self._parse_optional_positive_int(raw_filters.get('company_id'), 'company_id'),
            invoice_id=self._parse_optional_positive_int(raw_filters.get('invoice_id'), 'invoice_id'),
            customer_id=self._parse_optional_positive_int(raw_filters.get('customer_id'), 'customer_id'),
            payment_method=payment_method,
            status=status,
            date_from=date_from,
            date_to=date_to,
            search=self._normalize_text(raw_filters.get('search')),
        )

    def build_create_payload(self, raw_data: dict[str, Any] | None) -> PaymentCreatePayload:
        """
        Valida el body requerido para registrar un pago.
        """
        if not raw_data or not isinstance(raw_data, dict):
            raise ValueError('A valid JSON body is required')

        payment_method = self._normalize_text(raw_data.get('payment_method'))
        if payment_method not in PaymentMethods.ALL:
            raise ValueError(f'Invalid payment_method. Valid values: {", ".join(PaymentMethods.ALL)}')

        return PaymentCreatePayload(
            company_id=self._parse_positive_int(raw_data.get('company_id'), 'company_id'),
            invoice_id=self._parse_positive_int(raw_data.get('invoice_id'), 'invoice_id'),
            customer_id=self._parse_optional_positive_int(raw_data.get('customer_id'), 'customer_id'),
            amount=self._parse_amount(raw_data.get('amount')),
            payment_method=payment_method,
            payment_reference=self._normalize_text(raw_data.get('payment_reference')),
            payment_date=self._validate_iso_date(raw_data.get('payment_date') or date.today().isoformat(), 'payment_date'),
            notes=self._normalize_text(raw_data.get('notes')),
        )


class PaymentAccessService:
    """
    Gestiona validaciones de acceso por empresa.
    """

    def __init__(self, supabase: Any) -> None:
        self.supabase = supabase
        self.permissions = CompanyPermissionService(supabase)

    def ensure_company_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso de lectura a la empresa.
        """
        return self.permissions.ensure_permission(
            user,
            company_id,
            'view_payments',
            'You do not have access to payments in this company',
        )

    def ensure_write_access(self, user: dict[str, Any], company_id: int) -> dict[str, Any] | None:
        """
        Verifica acceso suficiente para registrar pagos.
        """
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_payments',
            'You do not have permission to register payments',
        )


class PaymentService:
    """
    Orquesta el modulo completo de pagos.
    """

    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.payment_model = Payment()
        self.company_setting_model = CompanySetting()
        self.audit_service = AuditService()
        self.email_service = EmailService()
        self.validator = PaymentValidationService()
        self.access = PaymentAccessService(self.supabase)

    def _get_invoice(self, invoice_id: int) -> dict[str, Any]:
        """
        Obtiene una factura por ID.
        """
        result = (
            self.supabase.table('invoices')
            .select(
                '''
                id, company_id, customer_id, invoice_number,
                currency, base_currency, exchange_rate, gross_total,
                total, total_base, status, issue_date, due_date, overdue_policy
                '''
            )
            .eq('id', invoice_id)
            .single()
            .execute()
        )

        if not result.data:
            raise ValueError('Invoice not found')

        return result.data

    def _get_customer(self, customer_id: int) -> dict[str, Any]:
        """
        Obtiene un cliente por ID.
        """
        result = (
            self.supabase.table('customers')
            .select('id, company_id, name, email, phone, notes, is_active')
            .eq('id', customer_id)
            .single()
            .execute()
        )

        if not result.data:
            raise ValueError('Customer not found')

        return result.data

    def _get_company_settings(self, company_id: int) -> dict[str, Any]:
        """
        Retorna configuracion operativa y de correo de la empresa.
        """
        defaults = {
            'currency': 'RD$',
            'supported_currencies': ['RD$'],
            'exchange_rates': {},
            'email_reply_to': '',
            'email_cc': '',
            'email_signature': '',
            'send_payment_receipt': True,
            'company_name': 'Empresa',
            'company_email': '',
        }

        try:
            settings = self.company_setting_model.get_by_company_id(company_id) or {}
        except Exception as error:
            print(f'Warning loading company settings for payment email: {error}')
            settings = {}

        try:
            company_result = (
                self.supabase.table('companies')
                .select('legal_name, email')
                .eq('id', company_id)
                .single()
                .execute()
            )
            company = company_result.data or {}
        except Exception as error:
            print(f'Warning loading company summary for payment email: {error}')
            company = {}

        merged = {
            **defaults,
            **settings,
            'company_name': company.get('legal_name') or defaults['company_name'],
            'company_email': company.get('email') or defaults['company_email'],
        }
        merged['currency'] = normalize_currency(merged.get('currency'), defaults['currency'])
        merged['exchange_rates'] = normalize_exchange_rates(
            merged.get('exchange_rates'),
            merged['currency'],
            merged.get('supported_currencies') or [merged['currency']],
        )
        return merged

    def _convert_amount_to_invoice_base(self, amount: Any, invoice: dict[str, Any]) -> Decimal:
        invoice_currency = normalize_currency(invoice.get('currency'), 'RD$')
        base_currency = normalize_currency(invoice.get('base_currency'), invoice_currency)
        exchange_rate = _to_decimal(invoice.get('exchange_rate') or 1)

        if invoice_currency == base_currency:
            return _quantize(amount)

        return _quantize(_to_decimal(amount) * exchange_rate)

    def _get_applied_base_totals_by_invoice_ids(self, invoice_ids: list[int]) -> dict[int, Decimal]:
        return self.payment_model.get_applied_totals_by_invoice_ids(invoice_ids, amount_field='amount_base')

    def _get_adjustment_summaries_by_invoice_ids(self, invoice_ids: list[int]) -> dict[int, dict[str, Decimal]]:
        if not invoice_ids:
            return {}

        result = (
            self.supabase.table('credit_notes')
            .select('invoice_id, amount')
            .in_('invoice_id', invoice_ids)
            .execute()
        )

        return summarize_adjustment_notes(result.data or [], _to_decimal)

    def _get_credit_note_totals_by_invoice_ids(self, invoice_ids: list[int]) -> dict[int, Decimal]:
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)
        return {
            invoice_id: summary['signed_total']
            for invoice_id, summary in adjustment_summaries.items()
        }

    def _get_effective_invoice_total(self, invoice: dict[str, Any], adjustment_summaries: dict[int, dict[str, Decimal]]) -> Decimal:
        invoice_id = int(invoice['id'])
        original_total = _to_decimal(invoice.get('total'))
        adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
        return max(original_total - adjustment_summary['signed_total'], Decimal('0'))

    def _calculate_invoice_status(
        self,
        invoice_total: Decimal,
        total_paid: Decimal,
        due_date: Any = None,
        overdue_policy: str | None = None,
    ) -> str:
        """
        Determina el estado correcto de la factura despues del pago.
        """
        return resolve_invoice_status(
            invoice_total,
            total_paid,
            due_date,
            overdue_policy=overdue_policy or InvoiceOverduePolicies.MARK_OVERDUE,
        )

    def _update_invoice_status(self, invoice_id: int, new_status: str, invoice: dict[str, Any] | None = None) -> None:
        """
        Actualiza el estado de la factura.
        """
        payload = {'status': new_status}
        if new_status == InvoiceStatus.VOIDED and invoice and invoice.get('status') != InvoiceStatus.VOIDED:
            payload['void_reason'] = invoice.get('void_reason') or AUTO_CANCEL_REASON
            payload['void_date'] = datetime.now().isoformat()
        self.supabase.table('invoices').update(payload).eq('id', invoice_id).execute()

    def _refresh_customer_balance(self, company_id: int, customer_id: int) -> float:
        """
        Recalcula y actualiza outstanding_balance del cliente.
        """
        invoices_result = (
            self.supabase.table('invoices')
            .select('id, total, status')
            .eq('company_id', company_id)
            .eq('customer_id', customer_id)
            .neq('status', InvoiceStatus.VOIDED)
            .execute()
        )

        invoices = invoices_result.data or []
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        totals_by_invoice = self.payment_model.get_applied_totals_by_invoice_ids(invoice_ids)
        totals_by_invoice_base = self._get_applied_base_totals_by_invoice_ids(invoice_ids)
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)

        outstanding_balance = Decimal('0')
        for invoice in invoices:
            invoice_total = self._get_effective_invoice_total(invoice, adjustment_summaries)
            total_paid = totals_by_invoice.get(int(invoice['id']), Decimal('0'))
            total_paid_base = totals_by_invoice_base.get(int(invoice['id']), Decimal('0'))
            effective_status = self._calculate_invoice_status(
                invoice_total,
                total_paid,
                invoice.get('due_date'),
                invoice.get('overdue_policy'),
            )
            if effective_status == InvoiceStatus.VOIDED:
                self._update_invoice_status(int(invoice['id']), effective_status, invoice)
                continue
            pending_balance = max(invoice_total - total_paid, Decimal('0'))
            pending_balance_base = max(
                self._convert_amount_to_invoice_base(invoice_total, invoice) - total_paid_base,
                Decimal('0'),
            )
            outstanding_balance += pending_balance_base

        normalized_balance = float(_quantize(outstanding_balance))

        # Este campo es opcional porque algunas BD del proyecto
        # todavia no tienen outstanding_balance materializado.
        try:
            self.supabase.table('customers').update(
                {'outstanding_balance': normalized_balance}
            ).eq('id', customer_id).execute()
        except APIError as error:
            error_message = str(error)
            if 'outstanding_balance' not in error_message:
                raise

        return normalized_balance

    def _attach_pending_balances(self, payments: list[dict[str, Any]]) -> list[dict[str, Any]]:
        """
        Agrega el balance pendiente de la factura en cada pago.
        """
        invoice_ids = list({int(payment['invoice_id']) for payment in payments if payment.get('invoice_id')})
        totals_by_invoice = self.payment_model.get_applied_totals_by_invoice_ids(invoice_ids)
        totals_by_invoice_base = self._get_applied_base_totals_by_invoice_ids(invoice_ids)
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)

        for payment in payments:
            invoice_id = payment.get('invoice_id')
            if not invoice_id:
                payment['invoice_pending_balance'] = 0.0
                payment['invoice_credit_notes_total'] = 0.0
                payment['invoice_debit_notes_total'] = 0.0
                payment['invoice_net_total'] = 0.0
                payment['invoice_net_total_base'] = float(_quantize(payment.get('amount_base') or payment.get('amount') or 0))
                payment['invoice_currency'] = payment.get('currency') or 'RD$'
                payment['invoice_base_currency'] = payment.get('base_currency') or payment['invoice_currency']
                payment['invoice_total_paid_base'] = float(_quantize(payment.get('amount_base') or payment.get('amount') or 0))
                payment['invoice_pending_balance_base'] = 0.0
                continue

            invoice_id = int(invoice_id)
            invoice = payment.get('invoices') or {'id': invoice_id, 'total': 0}
            adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
            invoice_total = self._get_effective_invoice_total(invoice, adjustment_summaries)
            invoice_total_base = self._convert_amount_to_invoice_base(invoice_total, invoice)
            total_paid = totals_by_invoice.get(invoice_id, Decimal('0'))
            total_paid_base = totals_by_invoice_base.get(invoice_id, Decimal('0'))
            pending_balance = max(invoice_total - total_paid, Decimal('0'))
            pending_balance_base = max(invoice_total_base - total_paid_base, Decimal('0'))

            payment['invoice_pending_balance'] = float(_quantize(pending_balance))
            payment['invoice_pending_balance_base'] = float(_quantize(pending_balance_base))
            payment['invoice_credit_notes_total'] = float(_quantize(adjustment_summary['credit_total']))
            payment['invoice_debit_notes_total'] = float(_quantize(adjustment_summary['debit_total']))
            payment['invoice_net_total'] = float(_quantize(invoice_total))
            payment['invoice_net_total_base'] = float(_quantize(invoice_total_base))
            payment['invoice_total_paid_base'] = float(_quantize(total_paid_base))
            payment['invoice_currency'] = invoice.get('currency') or payment.get('currency') or 'RD$'
            payment['invoice_base_currency'] = (
                invoice.get('base_currency')
                or payment.get('invoice_base_currency')
                or payment.get('base_currency')
                or payment['invoice_currency']
            )

        return payments

    def _get_receivables_for_company(self, company_id: int) -> list[dict[str, Any]]:
        result = (
            self.supabase.table('invoices')
            .select(
                '''
                id, company_id, customer_id, invoice_number,
                issue_date, due_date, currency, base_currency, exchange_rate,
                gross_total, total, total_base, status, overdue_policy,
                customers:customer_id(id, name, id_number, email, phone, notes)
                '''
            )
            .eq('company_id', company_id)
            .in_('status', InvoiceStatus.PAYABLE)
            .order('due_date', desc=False)
            .order('id', desc=False)
            .execute()
        )

        invoices = result.data or []
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        totals_by_invoice = self.payment_model.get_applied_totals_by_invoice_ids(invoice_ids)
        totals_by_invoice_base = self._get_applied_base_totals_by_invoice_ids(invoice_ids)
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)
        today = date.today()

        receivables: list[dict[str, Any]] = []
        for invoice in invoices:
            invoice_id = int(invoice['id'])
            adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
            invoice_total = self._get_effective_invoice_total(invoice, adjustment_summaries)
            invoice_total_base = self._convert_amount_to_invoice_base(invoice_total, invoice)
            total_paid = totals_by_invoice.get(invoice_id, Decimal('0'))
            total_paid_base = totals_by_invoice_base.get(invoice_id, Decimal('0'))
            effective_status = self._calculate_invoice_status(
                invoice_total,
                total_paid,
                invoice.get('due_date'),
                invoice.get('overdue_policy'),
            )
            if effective_status == InvoiceStatus.VOIDED:
                self._update_invoice_status(invoice_id, effective_status, invoice)
                continue
            pending_balance = max(invoice_total - total_paid, Decimal('0'))
            pending_balance_base = max(invoice_total_base - total_paid_base, Decimal('0'))

            if pending_balance <= 0:
                continue

            due_date = invoice.get('due_date')
            days_overdue = 0
            if due_date:
                due_date_obj = datetime.strptime(str(due_date).split('T')[0], '%Y-%m-%d').date()
                if due_date_obj < today:
                    days_overdue = (today - due_date_obj).days

            receivables.append(
                {
                    **invoice,
                    'credit_notes_total': float(_quantize(adjustment_summary['credit_total'])),
                    'debit_notes_total': float(_quantize(adjustment_summary['debit_total'])),
                    'net_total': float(_quantize(invoice_total)),
                    'net_total_base': float(_quantize(invoice_total_base)),
                    'currency': invoice.get('currency') or 'RD$',
                    'base_currency': invoice.get('base_currency') or invoice.get('currency') or 'RD$',
                    'total_paid': float(_quantize(total_paid)),
                    'total_paid_base': float(_quantize(total_paid_base)),
                    'pending_balance': float(_quantize(pending_balance)),
                    'pending_balance_base': float(_quantize(pending_balance_base)),
                    'days_overdue': days_overdue,
                }
            )

        return receivables

    def list_payments(self, user: dict[str, Any], raw_filters: dict[str, Any]) -> list[dict[str, Any]]:
        """
        Lista pagos aplicando validacion de acceso y filtros.
        """
        filters = self.validator.build_filters(raw_filters)

        if not filters.company_id and not filters.invoice_id:
            raise ValueError('company_id or invoice_id is required')

        if filters.invoice_id:
            invoice = self._get_invoice(filters.invoice_id)
            if filters.company_id and filters.company_id != int(invoice['company_id']):
                raise ValueError('invoice_id does not belong to the provided company_id')
            filters.company_id = int(invoice['company_id'])

        assert filters.company_id is not None
        self.access.ensure_company_access(user, filters.company_id)

        payments = self.payment_model.get_by_company(filters.company_id, filters.to_model_filters())
        return self._attach_pending_balances(payments)

    def get_payment(self, user: dict[str, Any], payment_id: int) -> dict[str, Any]:
        """
        Retorna el detalle de un pago.
        """
        payment = self.payment_model.get_by_id_with_relations(payment_id)
        if not payment:
            raise ValueError('Payment not found')

        self.access.ensure_company_access(user, int(payment['company_id']))
        enriched = self._attach_pending_balances([payment])
        return enriched[0]

    def create_payment(
        self,
        user: dict[str, Any],
        raw_data: dict[str, Any] | None,
        context: PaymentRequestContext | None = None,
    ) -> dict[str, Any]:
        """
        Registra un pago y actualiza balances relacionados.
        """
        payload = self.validator.build_create_payload(raw_data)
        self.access.ensure_write_access(user, payload.company_id)
        company_settings = self._get_company_settings(payload.company_id)

        invoice = self._get_invoice(payload.invoice_id)
        if int(invoice['company_id']) != payload.company_id:
            raise ValueError('Invoice does not belong to the provided company')

        effective_invoice_status = self._calculate_invoice_status(
            self._get_effective_invoice_total(invoice, self._get_adjustment_summaries_by_invoice_ids([payload.invoice_id])),
            self.payment_model.get_total_applied_for_invoice(payload.invoice_id),
            invoice.get('due_date'),
            invoice.get('overdue_policy'),
        )
        if effective_invoice_status != invoice.get('status'):
            self._update_invoice_status(payload.invoice_id, effective_invoice_status, invoice)
            invoice['status'] = effective_invoice_status

        if invoice['status'] not in InvoiceStatus.PAYABLE:
            raise ValueError('This invoice cannot receive more payments')

        invoice_customer_id = int(invoice['customer_id']) if invoice.get('customer_id') else None
        if not invoice_customer_id:
            raise ValueError('Invoice is missing a valid customer')

        if payload.customer_id and payload.customer_id != invoice_customer_id:
            raise ValueError('customer_id must match the invoice customer')

        customer = self._get_customer(invoice_customer_id)
        if int(customer['company_id']) != payload.company_id:
            raise ValueError('Customer does not belong to the provided company')
        if customer.get('is_active') is False:
            raise ValueError('Customer is inactive')

        total_paid = self.payment_model.get_total_applied_for_invoice(payload.invoice_id)
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids([payload.invoice_id])
        invoice_total = self._get_effective_invoice_total(invoice, adjustment_summaries)
        pending_balance = max(invoice_total - total_paid, Decimal('0'))

        if pending_balance <= 0:
            raise ValueError('Invoice is already fully paid')

        if payload.amount > pending_balance:
            raise ValueError(
                f'amount exceeds the pending balance. Pending: {float(_quantize(pending_balance)):.2f}'
            )

        payment = self.payment_model.create_payment(
            {
                'company_id': payload.company_id,
                'customer_id': invoice_customer_id,
                'invoice_id': payload.invoice_id,
                'amount': float(payload.amount),
                'currency': invoice.get('currency') or company_settings.get('currency', 'RD$'),
                'base_currency': invoice.get('base_currency') or company_settings.get('currency', 'RD$'),
                'exchange_rate': float(invoice.get('exchange_rate') or 1),
                'amount_base': float(self._convert_amount_to_invoice_base(payload.amount, invoice)),
                'payment_method': payload.payment_method,
                'payment_reference': payload.payment_reference,
                'payment_date': payload.payment_date,
                'status': Payment.STATUS_APPLIED,
                'notes': payload.notes,
                'created_by': user['id'],
            }
        )

        if not payment:
            raise RuntimeError('Error creating payment')

        new_total_paid = total_paid + payload.amount
        new_status = self._calculate_invoice_status(
            invoice_total,
            new_total_paid,
            invoice.get('due_date'),
            invoice.get('overdue_policy'),
        )
        self._update_invoice_status(payload.invoice_id, new_status, invoice)
        self._refresh_customer_balance(payload.company_id, invoice_customer_id)

        audit_context = context or PaymentRequestContext()
        self.audit_service.log(
            invoice_id=payload.invoice_id,
            user_id=user['id'],
            action='pay',
            description=(
                f'Payment of {invoice.get("currency") or company_settings.get("currency", "RD$")} {float(payload.amount):,.2f} via '
                f'{payload.payment_method} applied to {invoice["invoice_number"]}'
            ),
            new_data={
                'payment_id': payment['id'],
                'amount': float(payload.amount),
                'payment_method': payload.payment_method,
                'payment_date': payload.payment_date,
            },
            ip_address=audit_context.ip_address,
            user_agent=audit_context.user_agent,
        )

        payment_response = self.get_payment(user, int(payment['id']))
        payment_response['email_delivery'] = {
            'attempted': False,
            'sent': False,
            'error': None,
        }

        customer_email = ((payment_response.get('customers') or {}).get('email') or '').strip()
        should_send_receipt = bool(company_settings.get('send_payment_receipt')) and bool(customer_email)

        if should_send_receipt:
            payment_response['email_delivery']['attempted'] = True
            try:
                self.email_service.send_payment_receipt(payment_response, settings=company_settings)
                payment_response['email_delivery']['sent'] = True
                self.audit_service.log(
                    invoice_id=payload.invoice_id,
                    user_id=user['id'],
                    action='send_email',
                    description=(
                        f'Payment receipt sent to {customer_email} '
                        f'for {invoice["invoice_number"]}'
                    ),
                    new_data={
                        'payment_id': payment['id'],
                        'recipient': customer_email,
                        'email_type': 'payment_receipt',
                    },
                    ip_address=audit_context.ip_address,
                    user_agent=audit_context.user_agent,
                )
            except Exception as error:
                payment_response['email_delivery']['error'] = str(error)
                print(f'Warning sending payment receipt for payment {payment["id"]}: {error}')
                self.audit_service.log(
                    invoice_id=payload.invoice_id,
                    user_id=user['id'],
                    action='email_failed',
                    description=(
                        f'Payment receipt delivery failed for {invoice["invoice_number"]}: '
                        f'{error}'
                    ),
                    new_data={
                        'payment_id': payment['id'],
                        'recipient': customer_email,
                        'email_type': 'payment_receipt',
                    },
                    ip_address=audit_context.ip_address,
                    user_agent=audit_context.user_agent,
                )

        return payment_response

    def get_receivables(self, user: dict[str, Any], company_id: int) -> list[dict[str, Any]]:
        """
        Retorna las facturas con balance pendiente por cobrar.
        """
        self.access.ensure_company_access(user, company_id)
        return self._get_receivables_for_company(company_id)

    def send_receivable_reminder(
        self,
        user: dict[str, Any],
        invoice_id: int,
        context: PaymentRequestContext | None = None,
    ) -> dict[str, Any]:
        audit_context = context or PaymentRequestContext()
        invoice = self._get_invoice(invoice_id)
        company_id = int(invoice['company_id'])
        self.access.ensure_write_access(user, company_id)

        receivable = next(
            (item for item in self._get_receivables_for_company(company_id) if int(item['id']) == int(invoice_id)),
            None,
        )
        if not receivable:
            raise ValueError('Invoice does not have a pending balance available for reminder')

        customer = receivable.get('customers') or {}
        customer_email = str(customer.get('email') or '').strip()
        if not customer_email:
            raise ValueError('Customer does not have an email address')

        try:
            delivery = self.email_service.send_payment_reminder(
                receivable,
                customer_email,
                receivable.get('days_overdue') or 0,
            )
            self.audit_service.log(
                invoice_id=invoice_id,
                user_id=user['id'],
                action=AuditActions.SEND_REMINDER,
                description=f'Payment reminder sent for {receivable.get("invoice_number", invoice_id)}',
                new_data={
                    'recipient': customer_email,
                    'days_overdue': receivable.get('days_overdue') or 0,
                    'pending_balance': receivable.get('pending_balance') or 0,
                    'email_type': 'payment_reminder',
                },
                ip_address=audit_context.ip_address,
                user_agent=audit_context.user_agent,
            )
        except Exception as error:
            self.audit_service.log(
                invoice_id=invoice_id,
                user_id=user['id'],
                action=AuditActions.EMAIL_FAILED,
                description=(
                    f'Payment reminder delivery failed for '
                    f'{receivable.get("invoice_number", invoice_id)}: {error}'
                ),
                new_data={
                    'recipient': customer_email,
                    'email_type': 'payment_reminder',
                },
                ip_address=audit_context.ip_address,
                user_agent=audit_context.user_agent,
            )
            raise

        return {
            'sent': True,
            'invoice_id': invoice_id,
            'sent_to': customer_email,
            'days_overdue': receivable.get('days_overdue') or 0,
            'pending_balance': receivable.get('pending_balance') or 0,
            'delivery': delivery,
        }

    def get_stats(self, user: dict[str, Any], company_id: int) -> dict[str, Any]:
        """
        Calcula estadisticas resumidas del modulo de pagos.
        """
        self.access.ensure_company_access(user, company_id)
        company_settings = self._get_company_settings(company_id)
        base_currency = normalize_currency(company_settings.get('currency'), 'RD$')

        payments = self.payment_model.get_by_company(
            company_id,
            {'status': Payment.STATUS_APPLIED},
        )

        total_collected = sum(
            (_to_decimal(payment.get('amount_base') or payment.get('amount')) for payment in payments),
            Decimal('0'),
        )
        today_iso = date.today().isoformat()
        month_prefix = today_iso[:7]

        payments_today = [
            payment for payment in payments
            if str(payment.get('payment_date') or '').startswith(today_iso)
        ]
        payments_this_month = [
            payment for payment in payments
            if str(payment.get('payment_date') or '').startswith(month_prefix)
        ]

        receivables = self._get_receivables_for_company(company_id)
        outstanding_balance = sum(
            (_to_decimal(item.get('pending_balance_base') or item.get('pending_balance')) for item in receivables),
            Decimal('0'),
        )

        methods_breakdown: list[dict[str, Any]] = []
        for method in PaymentMethods.ALL:
            method_total = sum(
                (
                    _to_decimal(payment.get('amount_base') or payment.get('amount'))
                    for payment in payments
                    if payment.get('payment_method') == method
                ),
                Decimal('0'),
            )
            method_count = sum(1 for payment in payments if payment.get('payment_method') == method)
            percentage = Decimal('0')
            if total_collected > 0:
                percentage = (method_total / total_collected) * Decimal('100')

            methods_breakdown.append(
                {
                    'payment_method': method,
                    'label': PaymentMethods.LABELS.get(method, method.title()),
                    'count': method_count,
                    'total': float(_quantize(method_total)),
                    'percentage': float(_quantize(percentage)),
                }
            )

        average_payment = Decimal('0')
        if payments:
            average_payment = total_collected / Decimal(len(payments))

        return {
            'total_payments': len(payments),
            'total_collected': float(_quantize(total_collected)),
            'payments_today_count': len(payments_today),
            'payments_today_total': float(
                _quantize(
                    sum(
                        (_to_decimal(payment.get('amount_base') or payment.get('amount')) for payment in payments_today),
                        Decimal('0'),
                    )
                )
            ),
            'payments_this_month_total': float(
                _quantize(
                    sum(
                        (_to_decimal(payment.get('amount_base') or payment.get('amount')) for payment in payments_this_month),
                        Decimal('0'),
                    )
                )
            ),
            'average_payment': float(_quantize(average_payment)),
            'open_receivables': len(receivables),
            'outstanding_balance': float(_quantize(outstanding_balance)),
            'summary_currency': base_currency,
            'methods_breakdown': methods_breakdown,
        }
