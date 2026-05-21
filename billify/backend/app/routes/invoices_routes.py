"""
Rutas de Facturación (Invoices)
Refactorizado a inglés — nueva estructura de BD migrada
Tablas: invoices, invoice_items, invoice_sequences, credit_notes, invoice_audit
"""

from flask import Blueprint, request, jsonify
import io
import httpx
from postgrest.exceptions import APIError
from flask import send_file
from app.models.CompanySetting import CompanySetting
from app.services.AuditService import AuditService
from app.services.EmailService import EmailService
from app.services.invoice_pdf_service import InvoicePDFService
from app.services.stripe_payment_service import StripePaymentService
import os
import re
from app.core.supabase import get_supabase_client, reset_supabase_client
from app.middleware.permissions_middleware import token_required
from app.utils.adjustment_notes import empty_adjustment_summary, infer_adjustment_note_type, summarize_adjustment_notes
from app.utils.adjustment_reason_options import build_adjustment_reason_candidates, normalize_adjustment_reason
from app.utils.billing_profiles import (
    convert_from_base,
    convert_to_base,
    get_exchange_rate,
    normalize_currency,
    normalize_exchange_rates,
    normalize_supported_currencies,
)
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import AuditActions, InvoiceStatus
from app.utils.invoice_sequences import ensure_branch_invoice_sequence
from datetime import datetime, date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from app.utils.invoice_terms import (
    AUTO_CANCEL_REASON,
    InvoiceOverduePolicies,
    build_invoice_terms_text,
    calculate_due_date,
    normalize_overdue_policy,
    normalize_payment_terms_days,
    resolve_invoice_status,
)
from app.utils.invoice_verification import (
    build_invoice_verification_code,
    build_invoice_verification_url,
)

invoices_bp = Blueprint('invoices', __name__)
ALLOWED_ITBIS_RATES = {16.0, 18.0}




# ============================================================
# CLASE: InvoiceCalculator
# Calcula totales de items y facturas con precisión decimal
# ============================================================

class InvoiceCalculator:
    """Calculadora de totales para items y facturas."""

    @staticmethod
    def _to_decimal(value):
        return Decimal(str(value or 0)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    @classmethod
    def calculate_item(cls, quantity, unit_price, discount_percent=0, has_tax=True, tax_rate=18, is_tax_exempt=False):
        qty = Decimal(str(quantity))
        price = Decimal(str(unit_price))
        disc_pct = Decimal(str(discount_percent))
        tax_pct = Decimal(str(tax_rate))

        gross = cls._to_decimal(qty * price)
        discount_amount = cls._to_decimal(gross * disc_pct / 100)
        subtotal = cls._to_decimal(gross - discount_amount)

        tax_amount = Decimal('0.00')
        taxable_subtotal = Decimal('0.00')
        exempt_subtotal = subtotal
        if has_tax and not is_tax_exempt:
            taxable_subtotal = subtotal
            exempt_subtotal = Decimal('0.00')
            tax_amount = cls._to_decimal(subtotal * tax_pct / 100)

        total = cls._to_decimal(subtotal + tax_amount)
        return {
            'gross_amount': float(gross),
            'subtotal': float(subtotal),
            'taxable_subtotal': float(taxable_subtotal),
            'exempt_subtotal': float(exempt_subtotal),
            'discount_amount': float(discount_amount),
            'tax_amount': float(tax_amount),
            'total': float(total),
        }

    @staticmethod
    def calculate_invoice_totals(
        items,
        global_discount_percent=0,
        retention_rate=0,
        currency='RD$',
        base_currency='RD$',
        exchange_rates=None,
    ):
        subtotal = sum(Decimal(str(item.get('subtotal', 0))) for item in items)
        taxable_subtotal = sum(Decimal(str(item.get('taxable_subtotal', 0))) for item in items)
        exempt_subtotal = sum(Decimal(str(item.get('exempt_subtotal', 0))) for item in items)
        tax_amount = sum(Decimal(str(item.get('tax_amount', 0))) for item in items)

        disc = Decimal(str(global_discount_percent))
        retention_pct = Decimal(str(retention_rate or 0))
        global_discount = (subtotal * disc / 100).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        gross_total = (subtotal + tax_amount - global_discount).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        retention_amount = (taxable_subtotal * retention_pct / 100).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        total = (gross_total - retention_amount).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

        subtotal_base = convert_to_base(subtotal, currency, base_currency, exchange_rates or {})
        taxable_subtotal_base = convert_to_base(taxable_subtotal, currency, base_currency, exchange_rates or {})
        exempt_subtotal_base = convert_to_base(exempt_subtotal, currency, base_currency, exchange_rates or {})
        tax_amount_base = convert_to_base(tax_amount, currency, base_currency, exchange_rates or {})
        retention_amount_base = convert_to_base(retention_amount, currency, base_currency, exchange_rates or {})
        gross_total_base = convert_to_base(gross_total, currency, base_currency, exchange_rates or {})
        total_base = convert_to_base(total, currency, base_currency, exchange_rates or {})

        return {
            'currency': currency,
            'base_currency': base_currency,
            'subtotal': float(subtotal),
            'taxable_subtotal': float(taxable_subtotal),
            'exempt_subtotal': float(exempt_subtotal),
            'tax_amount': float(tax_amount),
            'discount_amount': float(global_discount),
            'retention_rate': float(retention_pct),
            'retention_amount': float(retention_amount),
            'gross_total': float(gross_total),
            'total': float(total),
            'subtotal_base': float(subtotal_base),
            'taxable_subtotal_base': float(taxable_subtotal_base),
            'exempt_subtotal_base': float(exempt_subtotal_base),
            'tax_amount_base': float(tax_amount_base),
            'retention_amount_base': float(retention_amount_base),
            'gross_total_base': float(gross_total_base),
            'total_base': float(total_base),
        }


class InvoiceValidator:
    """Valida las condiciones necesarias para crear una factura."""

    def __init__(self, supabase):
        self.supabase = supabase

    def validate_branch(self, branch_id, company_id):
        """Verifica que la sucursal pertenece a la empresa."""
        result = self.supabase.table('branches') \
            .select('id, code, ncf_series') \
            .eq('id', branch_id) \
            .eq('company_id', company_id) \
            .execute()
        if not result.data:
            raise ValueError('Branch not found or does not belong to this company')
        return result.data[0]

    def validate_customer(self, customer_id, company_id):
        """Verifica que el cliente existe, pertenece a la empresa y está activo."""
        result = self.supabase.table('customers') \
            .select('*') \
            .eq('id', customer_id) \
            .eq('company_id', company_id) \
            .single() \
            .execute()
        if not result.data:
            raise ValueError('Customer not found or does not belong to this company')
        if not result.data.get('is_active'):
            raise ValueError('Customer is inactive')
        return result.data

    def validate_product(self, product_id, company_id, branch_id, quantity, item_index):
        """Verifica que el producto existe, pertenece a la empresa/sucursal y tiene stock suficiente."""
        result = self.supabase.table('products') \
            .select('*') \
            .eq('id', product_id) \
            .eq('company_id', company_id) \
            .eq('branch_id', branch_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError(f'Item {item_index + 1}: Product not found or does not belong to this branch')

        product = result.data

        if not product.get('is_active'):
            raise ValueError(f'Item {item_index + 1}: Product "{product["name"]}" is inactive')

        # Validar stock solo si el producto lo controla
        if product.get('track_stock'):
            if not float(quantity).is_integer():
                raise ValueError(
                    f'Item {item_index + 1}: El producto "{product["name"]}" controla inventario; '
                    'la cantidad debe ser un numero entero'
                )

            available = float(product.get('stock') or 0)
            if available < quantity:
                raise ValueError(
                    f'Insufficient stock for "{product["name"]}". '
                    f'Available: {available}, Requested: {quantity}'
                )

        return product


# ============================================================
# CLASE: InvoiceService
# Orquesta la creación de facturas en la BD
# ============================================================

class InvoiceService:
    """Servicio principal para creación y gestión de facturas."""

    def __init__(self):
        self.supabase = get_supabase_client()
        self.calculator = InvoiceCalculator()
        self.validator = InvoiceValidator(self.supabase)
        self.company_setting_model = CompanySetting()
        self.audit_service = AuditService()
        self.email_service = EmailService()
        self.permissions = CompanyPermissionService(self.supabase)

    def _check_access(self, user_id, company_id):
        """Verifica que el usuario tenga acceso a la empresa."""
        last_error = None

        for attempt in range(2):
            try:
                result = self.supabase.table('company_users') \
                    .select('company_role, is_owner') \
                    .eq('user_id', user_id) \
                    .eq('company_id', company_id) \
                    .execute()
                return result.data[0] if result.data else None
            except (httpx.TimeoutException, httpx.TransportError) as error:
                last_error = error
                reset_supabase_client()
                self.supabase = get_supabase_client()
                self.validator = InvoiceValidator(self.supabase)
                if attempt == 1:
                    raise

        if last_error:
            raise last_error

        return None

    def _ensure_invoice_view_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'view_invoices',
            'You do not have access to invoices in this company',
        )

    def _ensure_invoice_write_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'create_invoice',
            'Your role cannot create invoices in this company',
        )

    def _ensure_void_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'void_invoice',
            'Your role cannot void invoices in this company',
        )

    def _ensure_credit_note_access(self, user, company_id):
        return self.permissions.ensure_permission(
            user,
            company_id,
            'manage_credit_notes',
            'Your role cannot issue credit or debit notes in this company',
        )

    @staticmethod
    def _to_decimal(value):
        return Decimal(str(value or 0)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    def _get_company_settings(self, company_id):
        defaults = {
            'currency': 'RD$',
            'supported_currencies': ['RD$'],
            'exchange_rates': {},
            'default_retention_rate': 0.0,
            'allow_tax_exempt_customers': True,
            'payment_terms_days': 30,
            'default_overdue_policy': InvoiceOverduePolicies.MARK_OVERDUE,
            'auto_send_invoice': False,
            'attach_pdf_to_email': True,
            'email_reply_to': '',
            'email_cc': '',
            'email_signature': '',
        }

        if not company_id:
            return defaults

        try:
            stored = self.company_setting_model.get_by_company_id(company_id) or {}
            merged = {**defaults, **stored}
            merged['currency'] = normalize_currency(merged.get('currency'), defaults['currency'])
            merged['supported_currencies'] = normalize_supported_currencies(
                merged.get('supported_currencies'),
                merged['currency'],
            )
            merged['exchange_rates'] = normalize_exchange_rates(
                merged.get('exchange_rates'),
                merged['currency'],
                merged['supported_currencies'],
            )
            merged['default_retention_rate'] = float(merged.get('default_retention_rate') or 0)
            merged['allow_tax_exempt_customers'] = bool(merged.get('allow_tax_exempt_customers', True))
            return merged
        except Exception:
            return defaults

    def _persist_status_change(self, invoice, next_status):
        if not invoice or invoice.get('status') == next_status:
            return invoice

        payload = {
            'status': next_status,
            'updated_at': datetime.now().isoformat(),
        }

        if next_status == InvoiceStatus.VOIDED and invoice.get('status') != InvoiceStatus.VOIDED:
            payload['void_reason'] = invoice.get('void_reason') or AUTO_CANCEL_REASON
            payload['void_date'] = invoice.get('void_date') or datetime.now().isoformat()

        result = self.supabase.table('invoices').update(payload).eq('id', invoice['id']).execute()
        updated_invoice = result.data[0] if result.data else {**invoice, **payload}
        return {**invoice, **updated_invoice}

    def _sync_invoice_status(self, invoice, credit_note_totals=None, payment_totals=None, adjustment_summaries=None):
        if not invoice:
            return invoice

        credit_note_totals = credit_note_totals or {}
        payment_totals = payment_totals or {}
        adjustment_summaries = adjustment_summaries or {}
        enriched = self._enrich_invoice_financials(
            invoice,
            credit_note_totals,
            payment_totals,
            adjustment_summaries,
        )
        next_status = resolve_invoice_status(
            self._to_decimal(enriched['net_total']),
            self._to_decimal(enriched['total_paid']),
            invoice.get('due_date'),
            current_status=invoice.get('status'),
            overdue_policy=invoice.get('overdue_policy'),
        )

        if next_status != invoice.get('status'):
            persisted_invoice = self._persist_status_change(invoice, next_status)
            enriched = self._enrich_invoice_financials(
                persisted_invoice,
                credit_note_totals,
                payment_totals,
                adjustment_summaries,
            )

        return self._attach_verification_metadata(enriched)

    def _attach_verification_metadata(self, invoice):
        if not invoice:
            return invoice

        return {
            **invoice,
            'verification_code': build_invoice_verification_code(invoice),
            'verification_url': build_invoice_verification_url(invoice),
        }

    def _load_invoice_record(self, invoice_id):
        result = self.supabase.table('invoices')             .select('''
                *,
                customers:customer_id(*),
                branches:branch_id(*),
                companies:company_id(*),
                users:created_by(first_name, last_name, email)
            ''')             .eq('id', invoice_id)             .single()             .execute()

        if not result.data:
            raise ValueError('Invoice not found')

        invoice = result.data

        items = self.supabase.table('invoice_items')             .select('*')             .eq('invoice_id', invoice_id)             .order('sort_order')             .execute()

        invoice['items'] = items.data or []
        invoice['adjustment_notes'] = self._load_adjustment_notes(invoice_id)
        invoice['credit_notes'] = invoice['adjustment_notes']
        return invoice

    def _load_adjustment_notes(self, invoice_id):
        notes_result = self.supabase.table('credit_notes')             .select('*')             .eq('invoice_id', invoice_id)             .order('id', desc=True)             .execute()

        adjustment_notes = []
        for note in notes_result.data or []:
            amount = self._to_decimal(note.get('amount'))
            adjustment_notes.append({
                **note,
                'note_type': infer_adjustment_note_type(note),
                'display_amount': float(abs(amount)),
            })

        return adjustment_notes

    def _get_payment_totals_by_invoice_ids(self, invoice_ids):
        if not invoice_ids:
            return {}

        result = self.supabase.table('payments')             .select('invoice_id, amount')             .in_('invoice_id', invoice_ids)             .eq('status', 'applied')             .execute()

        totals = {}
        for payment in result.data or []:
            invoice_id = int(payment['invoice_id'])
            totals[invoice_id] = totals.get(invoice_id, Decimal('0.00')) + self._to_decimal(payment.get('amount'))

        return totals

    def _get_adjustment_summaries_by_invoice_ids(self, invoice_ids):
        if not invoice_ids:
            return {}

        result = self.supabase.table('credit_notes')             .select('invoice_id, amount')             .in_('invoice_id', invoice_ids)             .execute()

        return summarize_adjustment_notes(result.data or [], self._to_decimal)

    def _get_credit_note_totals_by_invoice_ids(self, invoice_ids):
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)
        return {
            invoice_id: summary['signed_total']
            for invoice_id, summary in adjustment_summaries.items()
        }

    def _resolve_invoice_status(self, total_due, total_paid, due_date, current_status=None, overdue_policy=None):
        return resolve_invoice_status(
            total_due,
            total_paid,
            due_date,
            current_status=current_status,
            overdue_policy=overdue_policy or InvoiceOverduePolicies.MARK_OVERDUE,
        )

    def _enrich_invoice_financials(self, invoice, credit_note_totals=None, payment_totals=None, adjustment_summaries=None):
        credit_note_totals = credit_note_totals or {}
        payment_totals = payment_totals or {}
        adjustment_summaries = adjustment_summaries or {}

        invoice_id = int(invoice['id'])
        original_total = self._to_decimal(invoice.get('total'))
        adjustment_summary = adjustment_summaries.get(invoice_id)

        if not adjustment_summary:
            signed_total = credit_note_totals.get(invoice_id, Decimal('0.00'))
            adjustment_summary = empty_adjustment_summary()
            adjustment_summary['signed_total'] = signed_total
            if signed_total >= Decimal('0.00'):
                adjustment_summary['credit_total'] = signed_total
            else:
                adjustment_summary['debit_total'] = abs(signed_total)

        signed_total = adjustment_summary['signed_total']
        net_total = max(original_total - signed_total, Decimal('0.00'))
        total_paid = min(payment_totals.get(invoice_id, Decimal('0.00')), net_total)
        pending_balance = max(net_total - total_paid, Decimal('0.00'))

        enriched = {
            **invoice,
            'original_total': float(original_total),
            'credit_notes_total': float(adjustment_summary['credit_total']),
            'debit_notes_total': float(adjustment_summary['debit_total']),
            'adjustment_notes_total': float(signed_total),
            'net_total': float(net_total),
            'total_paid': float(total_paid),
            'pending_balance': float(pending_balance),
        }
        return enriched

    def _generate_adjustment_note_number(self, company_id, prefix='NC'):
        result = self.supabase.table('credit_notes')             .select('note_number')             .eq('company_id', company_id)             .ilike('note_number', f'{prefix}-%')             .order('id', desc=True)             .limit(1)             .execute()

        latest_number = None
        if result.data:
            latest_number = result.data[0].get('note_number')

        sequence = 1
        if latest_number:
            try:
                sequence = int(str(latest_number).split('-')[-1]) + 1
            except (TypeError, ValueError):
                sequence = 1

        return f'{prefix}-{sequence:08d}'

    def _generate_credit_note_number(self, company_id):
        return self._generate_adjustment_note_number(company_id, 'NC')

    def _generate_debit_note_number(self, company_id):
        return self._generate_adjustment_note_number(company_id, 'ND')

    @staticmethod
    def _is_reason_constraint_error(error):
        return 'check_motivo_valido' in str(error)

    def _insert_adjustment_note(self, note_type, credit_note_data):
        try:
            result = self.supabase.table('credit_notes').insert(credit_note_data).execute()
            return result, credit_note_data['reason']
        except APIError as error:
            if not self._is_reason_constraint_error(error):
                raise
            last_error = error

        for candidate_reason in build_adjustment_reason_candidates(note_type, credit_note_data.get('reason')):
            if candidate_reason == credit_note_data.get('reason'):
                continue
            try:
                retry_payload = {**credit_note_data, 'reason': candidate_reason}
                result = self.supabase.table('credit_notes').insert(retry_payload).execute()
                return result, candidate_reason
            except APIError as error:
                if not self._is_reason_constraint_error(error):
                    raise
                last_error = error

        raise last_error

    def _generate_invoice_number_for_branch(self, branch_id, branch=None):
        ensure_branch_invoice_sequence(self.supabase, branch_id, branch)

        for attempt in range(2):
            try:
                num_result = self.supabase.rpc('generate_invoice_number', {
                    'p_branch_id': branch_id
                }).execute()
                invoice_number = num_result.data
                if not invoice_number:
                    raise ValueError('Empty invoice number returned by sequence')
                prefijo, numero = invoice_number.split('-', 1)
                return invoice_number, prefijo, int(numero)
            except Exception as error:
                if 'No active sequence found for this branch' in str(error) and attempt == 0:
                    ensure_branch_invoice_sequence(self.supabase, branch_id, branch)
                    continue
                raise ValueError(f'Error generating invoice number: {str(error)}') from error

        raise ValueError('Error generating invoice number: sequence unavailable')

    def _normalize_invoice_search(self, search_term):
        return str(search_term or '').strip().lower()

    def _should_delegate_invoice_search(self, search_term):
        if not search_term:
            return False
        return '-' in search_term or bool(re.match(r'^[a-z]{1,4}\d', search_term, flags=re.IGNORECASE))

    def _invoice_matches_search(self, invoice, search_term):
        if not search_term:
            return True

        customer = invoice.get('customers') or {}
        branch = invoice.get('branches') or {}
        fields = (
            invoice.get('invoice_number'),
            customer.get('name'),
            customer.get('id_number'),
            customer.get('email'),
            branch.get('name'),
        )
        return any(search_term in str(field or '').lower() for field in fields)

    def list_invoices(self, user, company_id, filters=None):
        """Lista facturas de una empresa con filtros opcionales."""
        self._ensure_invoice_view_access(user, company_id)

        query = self.supabase.table('invoices') \
            .select('''
                *,
                customers:customer_id(id, name, id_number, email),
                branches:branch_id(id, name),
                users:created_by(first_name, last_name)
            ''') \
            .eq('company_id', company_id)

        search_term = self._normalize_invoice_search(filters.get('search') if filters else '')

        if filters:
            if filters.get('branch_id'):
                query = query.eq('branch_id', filters['branch_id'])
            if filters.get('customer_id'):
                query = query.eq('customer_id', filters['customer_id'])
            if filters.get('status'):
                query = query.eq('status', filters['status'])
            if filters.get('date_from'):
                query = query.gte('issue_date', filters['date_from'])
            if filters.get('date_to'):
                query = query.lte('issue_date', filters['date_to'])
            if search_term and self._should_delegate_invoice_search(search_term):
                query = query.ilike('invoice_number', f'%{search_term}%')
            if filters.get('limit'):
                query = query.limit(filters['limit'])

        result = query.order('issue_date', desc=True).order('id', desc=True).execute()
        invoices = result.data or []
        if search_term:
            invoices = [invoice for invoice in invoices if self._invoice_matches_search(invoice, search_term)]
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)
        payment_totals = self._get_payment_totals_by_invoice_ids(invoice_ids)

        return [
            self._sync_invoice_status(
                invoice,
                payment_totals=payment_totals,
                adjustment_summaries=adjustment_summaries,
            )
            for invoice in invoices
        ]

    def get_invoice(self, user, invoice_id):
        """Obtiene una factura con todos sus detalles."""
        invoice = self._load_invoice_record(invoice_id)
        self._ensure_invoice_view_access(user, invoice['company_id'])

        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids([invoice_id])
        payment_totals = self._get_payment_totals_by_invoice_ids([invoice_id])
        synced_invoice = self._sync_invoice_status(
            invoice,
            payment_totals=payment_totals,
            adjustment_summaries=adjustment_summaries,
        )
        synced_invoice['audit_history'] = self.audit_service.get_invoice_history(invoice_id)
        return synced_invoice

    def get_public_invoice_verification(self, invoice_id, verification_code):
        """
        Retorna una vista publica y validada de la factura para QR/correo.
        """
        invoice = self._load_invoice_record(invoice_id)
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids([invoice_id])
        payment_totals = self._get_payment_totals_by_invoice_ids([invoice_id])
        synced_invoice = self._sync_invoice_status(
            invoice,
            payment_totals=payment_totals,
            adjustment_summaries=adjustment_summaries,
        )

        expected_code = build_invoice_verification_code(synced_invoice)
        if expected_code != str(verification_code or '').strip().upper():
            raise ValueError('Invoice verification code is invalid')

        payment_options = StripePaymentService().get_public_payment_options(invoice_id, verification_code)
        company = synced_invoice.get('companies') or {}
        branch = synced_invoice.get('branches') or {}
        customer = synced_invoice.get('customers') or {}

        return {
            'verified': True,
            'verified_at': datetime.now().isoformat(),
            'verification_code': expected_code,
            'verification_url': build_invoice_verification_url(synced_invoice),
            'payment_options': payment_options,
            'invoice': {
                'id': synced_invoice.get('id'),
                'invoice_number': synced_invoice.get('invoice_number'),
                'issue_date': synced_invoice.get('issue_date'),
                'due_date': synced_invoice.get('due_date'),
                'status': synced_invoice.get('status'),
                'gross_total': synced_invoice.get('gross_total'),
                'subtotal': synced_invoice.get('subtotal'),
                'taxable_subtotal': synced_invoice.get('taxable_subtotal'),
                'exempt_subtotal': synced_invoice.get('exempt_subtotal'),
                'tax_amount': synced_invoice.get('tax_amount'),
                'discount_amount': synced_invoice.get('discount_amount'),
                'retention_rate': synced_invoice.get('retention_rate') or 0,
                'retention_amount': synced_invoice.get('retention_amount') or 0,
                'total': synced_invoice.get('total'),
                'original_total': synced_invoice.get('original_total'),
                'net_total': synced_invoice.get('net_total'),
                'total_paid': synced_invoice.get('total_paid'),
                'pending_balance': synced_invoice.get('pending_balance'),
                'currency': synced_invoice.get('currency') or 'RD$',
                'base_currency': synced_invoice.get('base_currency') or synced_invoice.get('currency') or 'RD$',
                'exchange_rate': synced_invoice.get('exchange_rate') or 1,
                'notes': synced_invoice.get('notes') or '',
                'terms': synced_invoice.get('terms') or '',
                'company': {
                    'legal_name': company.get('legal_name') or '',
                    'trade_name': company.get('trade_name') or '',
                    'rnc': company.get('rnc') or '',
                    'phone': company.get('phone') or '',
                    'email': company.get('email') or '',
                    'address': company.get('address') or '',
                    'logo_url': company.get('logo_url') or '',
                },
                'branch': {
                    'name': branch.get('name') or '',
                    'code': branch.get('code') or '',
                    'phone': branch.get('phone') or '',
                    'address': branch.get('address') or '',
                },
                'customer': {
                    'name': customer.get('name') or '',
                    'id_number': customer.get('id_number') or '',
                    'id_type': customer.get('id_type') or '',
                    'email': customer.get('email') or '',
                    'phone': customer.get('phone') or '',
                },
                'items': [
                    {
                        'product_name': item.get('product_name') or '',
                        'product_code': item.get('product_code') or '',
                        'quantity': item.get('quantity') or 0,
                        'unit_price': item.get('unit_price') or 0,
                        'discount_amount': item.get('discount_amount') or 0,
                        'tax_amount': item.get('tax_amount') or 0,
                        'total': item.get('total') or 0,
                    }
                    for item in synced_invoice.get('items') or []
                ],
            },
        }

    def send_invoice_email(self, user, invoice_id):
        invoice = self.get_invoice(user, invoice_id)
        company_settings = self._get_company_settings(invoice['company_id'])

        attach_pdf = bool(company_settings.get('attach_pdf_to_email', True))
        pdf_bytes = InvoicePDFService().generate(invoice) if attach_pdf else None

        self.email_service.send_invoice(invoice, pdf_bytes=pdf_bytes, settings=company_settings)
        self.audit_service.log_email_sent(
            invoice_id=invoice_id,
            user_id=user['id'],
            invoice_number=invoice.get('invoice_number', invoice_id),
            customer_email=(invoice.get('customers') or {}).get('email', ''),
            ip=request.remote_addr or '',
        )

        return {
            'sent': True,
            'invoice_id': invoice_id,
            'sent_to': (invoice.get('customers') or {}).get('email', ''),
            'attach_pdf': attach_pdf,
            'reply_to': company_settings.get('email_reply_to') or '',
        }

    def _maybe_auto_send_invoice_email(self, user, invoice, company_settings=None):
        settings = company_settings or self._get_company_settings(invoice.get('company_id'))
        result = {
            'sent': False,
            'mode': 'auto',
            'reason': 'disabled',
        }

        if not settings.get('auto_send_invoice'):
            return result

        customer_email = ((invoice or {}).get('customers') or {}).get('email')
        if not customer_email:
            return {**result, 'reason': 'customer_without_email'}

        try:
            attach_pdf = bool(settings.get('attach_pdf_to_email', True))
            pdf_bytes = InvoicePDFService().generate(invoice) if attach_pdf else None
            self.email_service.send_invoice(invoice, pdf_bytes=pdf_bytes, settings=settings)
            self.audit_service.log_email_sent(
                invoice_id=invoice['id'],
                user_id=user['id'],
                invoice_number=invoice.get('invoice_number', invoice['id']),
                customer_email=customer_email,
                ip=request.remote_addr or '',
            )
            return {
                'sent': True,
                'mode': 'auto',
                'sent_to': customer_email,
                'attach_pdf': attach_pdf,
            }
        except Exception as error:
            return {
                **result,
                'reason': 'delivery_error',
                'error': str(error),
            }

    def _build_invoice_draft(self, user, data):
        """
        Valida y calcula una factura sin persistirla.
        Permite reutilizar la misma logica para create y pre-check.
        """
        if not data or not isinstance(data, dict):
            raise ValueError('A valid JSON body is required')

        required = ['company_id', 'branch_id', 'customer_id', 'items']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        try:
            company_id = int(data['company_id'])
            branch_id = int(data['branch_id'])
            customer_id = int(data['customer_id'])
        except (TypeError, ValueError) as error:
            raise ValueError('company_id, branch_id and customer_id must be valid numbers') from error

        items_input = data['items']
        if not isinstance(items_input, list) or not items_input:
            raise ValueError('Invoice must have at least one item')

        company_settings = self._get_company_settings(company_id)
        base_currency = company_settings.get('currency', 'RD$')
        supported_currencies = company_settings.get('supported_currencies') or [base_currency]
        exchange_rates = company_settings.get('exchange_rates') or {}

        self._ensure_invoice_write_access(user, company_id)

        branch = self.validator.validate_branch(branch_id, company_id)
        customer = self.validator.validate_customer(customer_id, company_id)

        invoice_currency = normalize_currency(
            data.get('currency') or customer.get('preferred_currency') or base_currency,
            base_currency,
        )
        if invoice_currency not in supported_currencies:
            raise ValueError(f'Currency {invoice_currency} is not enabled for this company')

        exchange_rate = get_exchange_rate(invoice_currency, base_currency, exchange_rates)
        customer_tax_exempt = not bool(customer.get('has_tax', True))
        if customer_tax_exempt and not company_settings.get('allow_tax_exempt_customers', True):
            raise ValueError('Tax exempt customers are not enabled for this company')

        try:
            retention_rate = float(
                data.get(
                    'retention_rate',
                    customer.get('retention_rate', company_settings.get('default_retention_rate', 0)) or 0,
                )
            )
        except (TypeError, ValueError) as error:
            raise ValueError('retention_rate must be a valid number') from error

        if retention_rate < 0 or retention_rate > 100:
            raise ValueError('retention_rate must be between 0 and 100')

        processed_items = []
        stock_warnings = []
        for i, item in enumerate(items_input):
            if not item.get('product_id'):
                raise ValueError(f'Item {i + 1}: product_id is required')

            try:
                product_id = int(item['product_id'])
            except (TypeError, ValueError) as error:
                raise ValueError(f'Item {i + 1}: product_id must be a valid number') from error

            try:
                quantity = float(item.get('quantity', 0))
            except (TypeError, ValueError) as error:
                raise ValueError(f'Item {i + 1}: quantity must be a valid number') from error

            if quantity <= 0:
                raise ValueError(f'Item {i + 1}: quantity must be greater than 0')

            try:
                discount_pct = float(item.get('discount_percent', 0) or 0)
            except (TypeError, ValueError) as error:
                raise ValueError(f'Item {i + 1}: discount_percent must be a valid number') from error

            product = self.validator.validate_product(product_id, company_id, branch_id, quantity, i)
            product_tax_rate = float(product.get('tax_rate', company_settings.get('tax_rate', 18)) or company_settings.get('tax_rate', 18))
            if product.get('has_tax', True) and product_tax_rate not in ALLOWED_ITBIS_RATES:
                raise ValueError(f'Item {i + 1}: tax_rate must be 16 or 18')
            unit_price = convert_from_base(product['price'], invoice_currency, base_currency, exchange_rates)
            is_tax_exempt = customer_tax_exempt and bool(product.get('has_tax', True))
            if product.get('track_stock'):
                current_stock = float(product.get('stock') or 0)
                remaining_stock = current_stock - quantity
                min_stock = float(product.get('min_stock') or 0)
                if remaining_stock <= 0:
                    stock_warnings.append({
                        'code': 'stock_depleted_after_invoice',
                        'level': 'warning',
                        'message': f'El producto "{product["name"]}" quedara agotado con esta factura.',
                    })
                elif min_stock > 0 and current_stock > min_stock and remaining_stock < min_stock:
                    stock_warnings.append({
                        'code': 'low_stock_after_invoice',
                        'level': 'warning',
                        'message': (
                            f'El producto "{product["name"]}" quedara por debajo del minimo: '
                            f'{remaining_stock:g} disponible, minimo {min_stock:g}.'
                        ),
                    })

            totals = self.calculator.calculate_item(
                quantity=quantity,
                unit_price=unit_price,
                discount_percent=discount_pct,
                has_tax=product.get('has_tax', True),
                tax_rate=product_tax_rate,
                is_tax_exempt=is_tax_exempt,
            )

            subtotal_base = convert_to_base(totals['subtotal'], invoice_currency, base_currency, exchange_rates)
            tax_amount_base = convert_to_base(totals['tax_amount'], invoice_currency, base_currency, exchange_rates)
            total_base = convert_to_base(totals['total'], invoice_currency, base_currency, exchange_rates)

            processed_items.append({
                'product_id': product['id'],
                'product_code': product['code'],
                'product_name': product['name'],
                'description': product.get('description', ''),
                'quantity': quantity,
                'unit_of_measure': product.get('unit_of_measure', 'unidad'),
                'unit_price': float(unit_price),
                'gross_amount': totals['gross_amount'],
                'discount_percent': discount_pct,
                'discount_amount': totals['discount_amount'],
                'has_tax': bool(product.get('has_tax', True)),
                'is_tax_exempt': is_tax_exempt,
                'tax_rate': product_tax_rate,
                'tax_amount': totals['tax_amount'],
                'subtotal': totals['subtotal'],
                'taxable_subtotal': totals['taxable_subtotal'],
                'exempt_subtotal': totals['exempt_subtotal'],
                'subtotal_base': float(subtotal_base),
                'tax_amount_base': float(tax_amount_base),
                'total_base': float(total_base),
                'total': totals['total'],
                'sort_order': i,
            })

        try:
            global_discount = float(data.get('discount_percent', 0) or 0)
        except (TypeError, ValueError) as error:
            raise ValueError('Invoice discount_percent must be a valid number') from error

        invoice_totals = self.calculator.calculate_invoice_totals(
            processed_items,
            global_discount,
            retention_rate,
            currency=invoice_currency,
            base_currency=base_currency,
            exchange_rates=exchange_rates,
        )

        issue_date = str(data.get('issue_date') or date.today().isoformat())
        try:
            issue_date_obj = date.fromisoformat(issue_date)
        except ValueError as error:
            raise ValueError('Issue date is invalid') from error

        payment_terms_days = normalize_payment_terms_days(
            data.get('payment_terms_days'),
            company_settings.get('payment_terms_days', customer.get('credit_days', 30)),
        )
        overdue_policy = normalize_overdue_policy(
            data.get('overdue_policy'),
            company_settings.get('default_overdue_policy', InvoiceOverduePolicies.MARK_OVERDUE),
        )
        due_date = str(data.get('due_date') or calculate_due_date(issue_date_obj.isoformat(), payment_terms_days))
        try:
            due_date_obj = date.fromisoformat(due_date)
        except ValueError as error:
            raise ValueError('Due date is invalid') from error

        if due_date_obj < issue_date_obj:
            raise ValueError('Due date cannot be earlier than issue date')

        extra_terms = str(data.get('terms_additional') or '').strip()
        terms_text = build_invoice_terms_text(payment_terms_days, overdue_policy, extra_terms)

        warnings = []
        if not str(customer.get('email') or '').strip():
            warnings.append({
                'code': 'customer_without_email',
                'level': 'warning',
                'message': 'El cliente no tiene un correo registrado; no se podra enviar la factura por email hasta agregarlo.',
            })
        if customer_tax_exempt:
            warnings.append({
                'code': 'customer_tax_exempt',
                'level': 'info',
                'message': 'La factura se emitira sin ITBIS por la configuracion tributaria del cliente.',
            })
        if invoice_currency != base_currency:
            warnings.append({
                'code': 'multi_currency_invoice',
                'level': 'info',
                'message': f'Se aplicara una equivalencia de {base_currency} {float(exchange_rate):,.4f} por cada 1 {invoice_currency}.',
            })
        warnings.extend(stock_warnings)

        return {
            'company_id': company_id,
            'branch_id': branch_id,
            'customer_id': customer_id,
            'branch': branch,
            'customer': customer,
            'currency': invoice_currency,
            'base_currency': base_currency,
            'exchange_rate': float(exchange_rate),
            'retention_rate': retention_rate,
            'processed_items': processed_items,
            'invoice_totals': invoice_totals,
            'global_discount': global_discount,
            'issue_date': issue_date_obj.isoformat(),
            'due_date': due_date_obj.isoformat(),
            'payment_terms_days': payment_terms_days,
            'overdue_policy': overdue_policy,
            'terms_additional': extra_terms,
            'terms_text': terms_text,
            'notes': data.get('notes', ''),
            'warnings': warnings,
        }

    def precheck_invoice(self, user, data):
        draft = self._build_invoice_draft(user, data)
        invoice_total = self._to_decimal(draft['invoice_totals']['total'])
        preview_status = resolve_invoice_status(
            invoice_total,
            Decimal('0.00'),
            draft['due_date'],
            overdue_policy=draft['overdue_policy'],
        )

        return {
            'company_id': draft['company_id'],
            'currency': draft['currency'],
            'base_currency': draft['base_currency'],
            'exchange_rate': draft['exchange_rate'],
            'retention_rate': draft['retention_rate'],
            'branch': {
                'id': draft['branch']['id'],
                'name': draft['branch'].get('name'),
                'code': draft['branch'].get('code'),
            },
            'customer': {
                'id': draft['customer']['id'],
                'name': draft['customer'].get('name'),
                'email': draft['customer'].get('email'),
                'has_tax': draft['customer'].get('has_tax', True),
                'retention_rate': draft['customer'].get('retention_rate', 0),
                'preferred_currency': draft['customer'].get('preferred_currency'),
            },
            'issue_date': draft['issue_date'],
            'due_date': draft['due_date'],
            'payment_terms_days': draft['payment_terms_days'],
            'overdue_policy': draft['overdue_policy'],
            'terms': draft['terms_text'],
            'status_preview': preview_status,
            'totals': draft['invoice_totals'],
            'items': [
                {
                    'product_id': item['product_id'],
                    'product_code': item['product_code'],
                    'product_name': item['product_name'],
                    'quantity': item['quantity'],
                    'unit_price': item['unit_price'],
                    'subtotal': item['subtotal'],
                    'tax_amount': item['tax_amount'],
                    'total': item['total'],
                    'is_tax_exempt': item['is_tax_exempt'],
                }
                for item in draft['processed_items']
            ],
            'warnings': draft['warnings'],
        }

    def create_invoice(self, user, data):
        """
        Crea una factura completa con sus items.
        """
        draft = self._build_invoice_draft(user, data)

        invoice_number, prefijo, numero = self._generate_invoice_number_for_branch(draft['branch_id'], draft['branch'])

        invoice_data = {
            'company_id': draft['company_id'],
            'branch_id': draft['branch_id'],
            'customer_id': draft['customer_id'],
            'invoice_number': invoice_number,
            'prefijo': prefijo,
            'numero': numero,
            'currency': draft['currency'],
            'base_currency': draft['base_currency'],
            'exchange_rate': draft['exchange_rate'],
            'issue_date': draft['issue_date'],
            'due_date': draft['due_date'],
            'subtotal': draft['invoice_totals']['subtotal'],
            'taxable_subtotal': draft['invoice_totals']['taxable_subtotal'],
            'exempt_subtotal': draft['invoice_totals']['exempt_subtotal'],
            'discount_percent': draft['global_discount'],
            'discount_amount': draft['invoice_totals']['discount_amount'],
            'tax_amount': draft['invoice_totals']['tax_amount'],
            'retention_rate': draft['invoice_totals']['retention_rate'],
            'retention_amount': draft['invoice_totals']['retention_amount'],
            'gross_total': draft['invoice_totals']['gross_total'],
            'total': draft['invoice_totals']['total'],
            'subtotal_base': draft['invoice_totals']['subtotal_base'],
            'taxable_subtotal_base': draft['invoice_totals']['taxable_subtotal_base'],
            'exempt_subtotal_base': draft['invoice_totals']['exempt_subtotal_base'],
            'tax_amount_base': draft['invoice_totals']['tax_amount_base'],
            'retention_amount_base': draft['invoice_totals']['retention_amount_base'],
            'gross_total_base': draft['invoice_totals']['gross_total_base'],
            'total_base': draft['invoice_totals']['total_base'],
            'notes': draft['notes'],
            'terms': draft['terms_text'],
            'payment_terms_days': draft['payment_terms_days'],
            'overdue_policy': draft['overdue_policy'],
            'status': resolve_invoice_status(
                self._to_decimal(draft['invoice_totals']['total']),
                Decimal('0.00'),
                draft['due_date'],
                overdue_policy=draft['overdue_policy'],
            ),
            'created_by': user['id']
        }

        invoice_result = self.supabase.table('invoices').insert(invoice_data).execute()
        if not invoice_result.data:
            raise Exception('Error creating invoice')

        invoice_id = invoice_result.data[0]['id']

        processed_items = []
        for item in draft['processed_items']:
            item_payload = {
                **item,
                'invoice_id': invoice_id,
            }
            item_payload.pop('taxable_subtotal', None)
            item_payload.pop('exempt_subtotal', None)
            processed_items.append(item_payload)

        items_result = self.supabase.table('invoice_items').insert(processed_items).execute()

        if not items_result.data:
            self.supabase.table('invoices').delete().eq('id', invoice_id).execute()
            raise Exception('Error inserting invoice items')

        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': AuditActions.CREATE,
                'description': f'Invoice {invoice_number} created',
                'new_data': {
                    'invoice_number': invoice_number,
                    'company_id': draft['company_id'],
                    'branch_id': draft['branch_id'],
                    'customer_id': draft['customer_id'],
                    'currency': draft['currency'],
                    'exchange_rate': draft['exchange_rate'],
                    'gross_total': draft['invoice_totals']['gross_total'],
                    'retention_amount': draft['invoice_totals']['retention_amount'],
                    'total': draft['invoice_totals']['total'],
                    'payment_terms_days': draft['payment_terms_days'],
                    'overdue_policy': draft['overdue_policy'],
                },
                'ip_address': request.remote_addr,
                'user_agent': request.headers.get('User-Agent', ''),
            }).execute()
        except Exception:
            pass

        return self.get_invoice(user, invoice_id)

    def _create_adjustment_note(self, user, invoice_id, data, note_type='credito'):
        if not data or not isinstance(data, dict):
            raise ValueError('A valid JSON body is required')

        normalized_note_type = 'debito' if str(note_type or '').strip().lower() == 'debito' else 'credito'
        reason = str(data.get('reason') or '').strip()
        description = str(data.get('description') or '').strip()
        amount = self._to_decimal(data.get('amount'))

        if amount <= Decimal('0.00'):
            raise ValueError('Adjustment note amount must be greater than 0')
        if not reason:
            raise ValueError('Adjustment note reason is required')
        reason, description = normalize_adjustment_reason(normalized_note_type, reason, description)

        invoice_result = self.supabase.table('invoices')             .select('id, company_id, customer_id, invoice_number, total, status, due_date, overdue_policy')             .eq('id', invoice_id)             .single()             .execute()

        if not invoice_result.data:
            raise ValueError('Invoice not found')

        invoice = invoice_result.data
        self._ensure_credit_note_access(user, invoice['company_id'])

        if invoice['status'] == InvoiceStatus.VOIDED:
            raise ValueError('Cannot issue an adjustment note for a voided invoice')

        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids([invoice_id])
        payment_totals = self._get_payment_totals_by_invoice_ids([invoice_id])

        adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
        total_paid = payment_totals.get(invoice_id, Decimal('0.00'))
        original_total = self._to_decimal(invoice.get('total'))
        current_net_total = max(original_total - adjustment_summary['signed_total'], Decimal('0.00'))

        if normalized_note_type == 'credito':
            available_credit_balance = max(current_net_total - total_paid, Decimal('0.00'))
            if available_credit_balance <= Decimal('0.00'):
                raise ValueError('This invoice has no pending balance available for a credit note')
            if amount > available_credit_balance:
                raise ValueError(
                    f'Credit note amount exceeds the available balance. Available: {float(available_credit_balance):.2f}'
                )
            signed_amount = amount
            note_number = self._generate_credit_note_number(invoice['company_id'])
            new_total_due = max(current_net_total - amount, Decimal('0.00'))
            audit_action = AuditActions.CREDIT_NOTE
            note_label = 'Credit note'
        else:
            signed_amount = amount * Decimal('-1')
            note_number = self._generate_debit_note_number(invoice['company_id'])
            new_total_due = current_net_total + amount
            audit_action = AuditActions.DEBIT_NOTE
            note_label = 'Debit note'

        credit_note_data = {
            'company_id': invoice['company_id'],
            'invoice_id': invoice_id,
            'note_number': note_number,
            'amount': float(amount),
            'reason': reason,
            'description': description,
        }

        note_result, reason = self._insert_adjustment_note(normalized_note_type, credit_note_data)
        if not note_result.data:
            raise RuntimeError(f'Error creating {normalized_note_type} note')

        new_status = self._resolve_invoice_status(
            new_total_due,
            total_paid,
            invoice.get('due_date'),
            invoice.get('status'),
            invoice.get('overdue_policy'),
        )

        self.supabase.table('invoices').update({
            'status': new_status,
            'updated_at': datetime.now().isoformat(),
        }).eq('id', invoice_id).execute()

        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': audit_action,
                'description': f'{note_label} {note_number} issued for {invoice["invoice_number"]}',
                'new_data': {
                    'note_number': note_number,
                    'note_type': normalized_note_type,
                    'amount': float(amount),
                    'signed_amount': float(signed_amount),
                    'reason': reason,
                    'description': description,
                    'status': new_status,
                },
                'ip_address': request.remote_addr,
                'user_agent': request.headers.get('User-Agent', ''),
            }).execute()
        except Exception:
            pass

        return self.get_invoice(user, invoice_id)

    def create_credit_note(self, user, invoice_id, data):
        return self._create_adjustment_note(user, invoice_id, data, note_type='credito')

    def create_debit_note(self, user, invoice_id, data):
        return self._create_adjustment_note(user, invoice_id, data, note_type='debito')

    def void_invoice(self, user, invoice_id, reason):
        """
        Anula una factura.
        Solo puede hacerlo owner o admin de la empresa.
        """
        if not reason:
            raise ValueError('Void reason is required')

        invoice_result = self.supabase.table('invoices')             .select('*')             .eq('id', invoice_id)             .single()             .execute()

        if not invoice_result.data:
            raise ValueError('Invoice not found')

        invoice = invoice_result.data
        membership = self._ensure_void_access(user, invoice['company_id'])
        actor_role = 'super_admin' if user.get('is_super_admin') else self.permissions.resolve_role(membership)

        if invoice['status'] == InvoiceStatus.VOIDED:
            raise ValueError('Invoice is already voided')
        if invoice['status'] == InvoiceStatus.PAID:
            raise ValueError('Cannot void a paid invoice')

        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids([invoice_id])
        payment_totals = self._get_payment_totals_by_invoice_ids([invoice_id])
        adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
        original_total = self._to_decimal(invoice.get('total'))
        net_total = max(original_total - adjustment_summary['signed_total'], Decimal('0.00'))
        total_paid = min(payment_totals.get(invoice_id, Decimal('0.00')), net_total)
        pending_balance = max(net_total - total_paid, Decimal('0.00'))
        void_date = datetime.now().isoformat()

        update_result = self.supabase.table('invoices').update({
            'status': InvoiceStatus.VOIDED,
            'void_reason': reason,
            'void_date': void_date,
            'voided_by': user['id']
        }).eq('id', invoice_id).execute()

        try:
            self.supabase.table('invoice_audit').insert({
                'invoice_id': invoice_id,
                'user_id': user['id'],
                'action': AuditActions.VOID,
                'description': f'Invoice {invoice.get("invoice_number") or invoice_id} voided. Reason: {reason}',
                'previous_data': {
                    'status': invoice.get('status'),
                    'invoice_number': invoice.get('invoice_number'),
                    'company_id': invoice.get('company_id'),
                    'customer_id': invoice.get('customer_id'),
                    'issue_date': invoice.get('issue_date'),
                    'due_date': invoice.get('due_date'),
                    'void_reason': invoice.get('void_reason'),
                    'void_date': invoice.get('void_date'),
                    'voided_by': invoice.get('voided_by'),
                    'financial_snapshot': {
                        'original_total': float(original_total),
                        'credit_notes_total': float(adjustment_summary['credit_total']),
                        'debit_notes_total': float(adjustment_summary['debit_total']),
                        'adjustment_notes_total': float(adjustment_summary['signed_total']),
                        'net_total': float(net_total),
                        'total_paid': float(total_paid),
                        'pending_balance': float(pending_balance),
                    },
                },
                'new_data': {
                    'status': InvoiceStatus.VOIDED,
                    'void_reason': reason,
                    'void_date': void_date,
                    'voided_by': user['id'],
                    'actor_role': actor_role,
                    'invoice_number': invoice.get('invoice_number'),
                    'financial_snapshot_before_void': {
                        'original_total': float(original_total),
                        'credit_notes_total': float(adjustment_summary['credit_total']),
                        'debit_notes_total': float(adjustment_summary['debit_total']),
                        'adjustment_notes_total': float(adjustment_summary['signed_total']),
                        'net_total': float(net_total),
                        'total_paid': float(total_paid),
                        'pending_balance': float(pending_balance),
                    },
                },
                'ip_address': request.remote_addr,
                'user_agent': request.headers.get('User-Agent', ''),
            }).execute()
        except Exception:
            pass

        return update_result.data[0] if update_result.data else None

    def get_stats(self, user, company_id):
        """Retorna estadísticas de facturas de una empresa."""
        self._ensure_invoice_view_access(user, company_id)
        result = self.supabase.table('invoices') \
            .select('id, total, status, issue_date, due_date') \
            .eq('company_id', company_id) \
            .execute()

        invoices = result.data or []
        invoice_ids = [int(invoice['id']) for invoice in invoices]
        adjustment_summaries = self._get_adjustment_summaries_by_invoice_ids(invoice_ids)
        payment_totals = self._get_payment_totals_by_invoice_ids(invoice_ids)
        today = date.today()
        first_of_month = today.replace(day=1).isoformat()

        stats = {
            'total_invoices': len(invoices),
            'pending': 0,
            'paid': 0,
            'overdue': 0,
            'voided': 0,
            'total_billed': 0.0,
            'total_pending': 0.0,
            'total_collected': 0.0,
            'month_invoices': 0,
            'month_total': 0.0,
        }

        for invoice in invoices:
            enriched_invoice = self._sync_invoice_status(
                invoice,
                payment_totals=payment_totals,
                adjustment_summaries=adjustment_summaries,
            )
            resolved_status = enriched_invoice['status']

            if resolved_status == InvoiceStatus.PENDING:
                stats['pending'] += 1
            elif resolved_status == InvoiceStatus.PAID:
                stats['paid'] += 1
            elif resolved_status == InvoiceStatus.OVERDUE:
                stats['overdue'] += 1
            elif resolved_status == InvoiceStatus.VOIDED:
                stats['voided'] += 1

            if resolved_status != InvoiceStatus.VOIDED:
                stats['total_billed'] += float(enriched_invoice['net_total'])
                stats['total_pending'] += float(enriched_invoice['pending_balance'])
                stats['total_collected'] += float(enriched_invoice['total_paid'])

                if invoice['issue_date'] >= first_of_month:
                    stats['month_invoices'] += 1
                    stats['month_total'] += float(enriched_invoice['net_total'])

        return stats


# ============================================================
# RUTAS HTTP
# ============================================================

@invoices_bp.route('/invoices', methods=['GET'])
@token_required
def list_invoices():
    """GET /api/invoices?company_id=X — Lista facturas con filtros."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        filters = {
            'branch_id': request.args.get('branch_id', type=int),
            'customer_id': request.args.get('customer_id', type=int),
            'status': request.args.get('status'),
            'date_from': request.args.get('date_from'),
            'date_to': request.args.get('date_to'),
            'search': request.args.get('search'),
            'limit': request.args.get('limit', type=int),
        }
        # Limpiar filtros vacíos
        filters = {k: v for k, v in filters.items() if v}

        service = InvoiceService()
        invoices = service.list_invoices(request.user, company_id, filters)
        return jsonify({'success': True, 'data': invoices}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        print(f"Error list_invoices: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>', methods=['GET'])
@token_required
def get_invoice(invoice_id):
    """GET /api/invoices/:id — Obtiene detalle completo de una factura."""
    try:
        service = InvoiceService()
        invoice = service.get_invoice(request.user, invoice_id)
        return jsonify({'success': True, 'data': invoice}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"Error get_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/precheck', methods=['POST'])
@token_required
def precheck_invoice():
    """
    POST /api/invoices/precheck ? valida y calcula la factura sin persistirla.
    """
    try:
        service = InvoiceService()
        data = request.get_json()
        preview = service.precheck_invoice(request.user, data)
        return jsonify({
            'success': True,
            'message': 'Invoice pre-check completed successfully',
            'data': preview,
        }), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"Error precheck_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices', methods=['POST'])
@token_required
def create_invoice():
    """
    POST /api/invoices — Crea una nueva factura.

    Body esperado:
    {
        "company_id": 1,
        "branch_id": 1,
        "customer_id": 5,
        "issue_date": "2026-03-22",
        "items": [
            {
                "product_id": 10,
                "quantity": 5,
                "discount_percent": 0
            }
        ],
        "discount_percent": 0,
        "notes": "",
        "terms": ""
    }
    """
    try:
        service = InvoiceService()
        data = request.get_json()
        invoice = service.create_invoice(request.user, data)
        email_delivery = service._maybe_auto_send_invoice_email(request.user, invoice)
        invoice['email_delivery'] = email_delivery
        return jsonify({
            'success': True,
            'message': f'Invoice {invoice["invoice_number"]} created successfully',
            'data': invoice
        }), 201

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except (httpx.TimeoutException, httpx.TransportError) as e:
        print(f"Error create_invoice: {e}")
        import traceback
        traceback.print_exc()
        reset_supabase_client()
        return jsonify({
            'success': False,
            'error': 'El servicio de datos no respondió a tiempo. Intenta crear la factura nuevamente.',
        }), 503
    except Exception as e:
        print(f"Error create_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>/void', methods=['PUT'])
@token_required
def void_invoice(invoice_id):
    """
    PUT /api/invoices/:id/void — Anula una factura.

    Body:
    {
        "void_reason": "Error en el cliente"
    }
    """
    try:
        data = request.get_json() or {}
        reason = data.get('void_reason')

        service = InvoiceService()
        result = service.void_invoice(request.user, invoice_id, reason)
        return jsonify({
            'success': True,
            'message': 'Invoice voided successfully',
            'data': result
        }), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"Error void_invoice: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>/credit-notes', methods=['POST'])
@token_required
def create_credit_note(invoice_id):
    """
    POST /api/invoices/:id/credit-notes — Emite una nota de crédito.

    Body:
    {
        "amount": 150.00,
        "reason": "Devolución parcial",
        "description": "Ajuste por mercancía devuelta"
    }
    """
    try:
        data = request.get_json()
        service = InvoiceService()
        invoice = service.create_credit_note(request.user, invoice_id, data)
        return jsonify({
            'success': True,
            'message': 'Credit note created successfully',
            'data': invoice
        }), 201

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"Error create_credit_note: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>/debit-notes', methods=['POST'])
@token_required
def create_debit_note(invoice_id):
    """POST /api/invoices/:id/debit-notes - Create debit note."""
    try:
        data = request.get_json()
        service = InvoiceService()
        invoice = service.create_debit_note(request.user, invoice_id, data)
        return jsonify({
            'success': True,
            'message': 'Debit note created successfully',
            'data': invoice
        }), 201

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"Error create_debit_note: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/invoices/<int:invoice_id>/send-email', methods=['POST'])
@token_required
def send_invoice_email(invoice_id):
    """
    POST /api/invoices/:id/send-email - Envia la factura por correo.
    """
    try:
        service = InvoiceService()
        delivery = service.send_invoice_email(request.user, invoice_id)
        return jsonify({
            'success': True,
            'message': 'Invoice email sent successfully',
            'data': delivery,
        }), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 400
    except Exception as e:
        print(f"Error send_invoice_email: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500


@invoices_bp.route('/public/invoices/<int:invoice_id>/verify/<verification_code>', methods=['GET'])
def verify_public_invoice(invoice_id, verification_code):
    """GET /api/public/invoices/:id/verify/:code - Vista publica para QR/correo."""
    try:
        service = InvoiceService()
        payload = service.get_public_invoice_verification(invoice_id, verification_code)
        return jsonify({'success': True, 'data': payload}), 200
    except ValueError as error:
        return jsonify({'success': False, 'error': str(error)}), 404
    except Exception as error:
        print(f"Error verify_public_invoice: {error}")
        return jsonify({'success': False, 'error': str(error)}), 500


@invoices_bp.route('/invoices/stats', methods=['GET'])
@token_required
def stats_invoices():
    """GET /api/invoices/stats?company_id=X — Estadísticas de facturas."""
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        service = InvoiceService()
        stats = service.get_stats(request.user, company_id)
        return jsonify({'success': True, 'data': stats}), 200

    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except Exception as e:
        print(f"Error stats_invoices: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500
    
@invoices_bp.route('/invoices/<int:invoice_id>/pdf', methods=['GET'])
@token_required
def download_invoice_pdf(invoice_id):
    """
    GET /api/invoices/:id/pdf — Genera y descarga el PDF de una factura.
    RF-12: Generación de PDF.
    """
    try:
        service = InvoiceService()
        invoice = service.get_invoice(request.user, invoice_id)

        if invoice.get('status') == 'voided':
            return jsonify({'success': False, 'error': 'Cannot generate PDF for a voided invoice'}), 400

        pdf_service = InvoicePDFService()
        pdf_bytes = pdf_service.generate(invoice)

        filename = f"Factura_{invoice.get('invoice_number', invoice_id)}.pdf"

        return send_file(
            io.BytesIO(pdf_bytes),
            mimetype='application/pdf',
            as_attachment=True,
            download_name=filename
        )
    except PermissionError as e:
        return jsonify({'success': False, 'error': str(e)}), 403
    except ValueError as e:
        return jsonify({'success': False, 'error': str(e)}), 404
    except Exception as e:
        print(f"Error download_invoice_pdf: {e}")
        import traceback; traceback.print_exc()
        return jsonify({'success': False, 'error': str(e)}), 500
