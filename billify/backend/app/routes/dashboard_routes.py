"""Dashboard overview routes."""

from __future__ import annotations

from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

from flask import Blueprint, jsonify, request

from app.core.supabase import get_supabase_client
from app.middleware.permissions_middleware import token_required
from app.utils.adjustment_notes import empty_adjustment_summary, summarize_adjustment_notes
from app.utils.company_permissions import CompanyPermissionService
from app.utils.constants import InvoiceStatus
from app.utils.invoice_terms import InvoiceOverduePolicies, resolve_invoice_status


dashboard_bp = Blueprint('dashboard', __name__)


TWO_DECIMALS = Decimal('0.01')


def _to_decimal(value: Any) -> Decimal:
    return Decimal(str(value or 0)).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)


class DashboardController:
    def __init__(self) -> None:
        self.supabase = get_supabase_client()
        self.permissions = CompanyPermissionService(self.supabase)

    def _ensure_company_access(self, user: dict[str, Any], company_id: int) -> None:
        self.permissions.ensure_company_access(user, company_id)

    def _get_payment_totals_by_invoice_ids(self, payments: list[dict[str, Any]]) -> dict[int, Decimal]:
        totals: dict[int, Decimal] = {}
        for payment in payments:
            invoice_id = payment.get('invoice_id')
            if not invoice_id:
                continue
            normalized_id = int(invoice_id)
            totals[normalized_id] = totals.get(normalized_id, Decimal('0.00')) + _to_decimal(payment.get('amount'))
        return totals

    def _resolve_invoice_metrics(
        self,
        invoice: dict[str, Any],
        payment_totals: dict[int, Decimal],
        adjustment_summaries: dict[int, dict[str, Decimal]],
    ) -> dict[str, Any]:
        invoice_id = int(invoice['id'])
        adjustment_summary = adjustment_summaries.get(invoice_id, empty_adjustment_summary())
        original_total = _to_decimal(invoice.get('total'))
        net_total = max(original_total - adjustment_summary['signed_total'], Decimal('0.00'))
        total_paid = min(payment_totals.get(invoice_id, Decimal('0.00')), net_total)
        pending_balance = max(net_total - total_paid, Decimal('0.00'))
        status = resolve_invoice_status(
            net_total,
            total_paid,
            invoice.get('due_date'),
            current_status=invoice.get('status'),
            overdue_policy=invoice.get('overdue_policy') or InvoiceOverduePolicies.MARK_OVERDUE,
        )

        return {
            'status': status,
            'original_total': original_total,
            'net_total': net_total,
            'total_paid': total_paid,
            'pending_balance': pending_balance,
            'credit_notes_total': adjustment_summary['credit_total'],
            'debit_notes_total': adjustment_summary['debit_total'],
        }

    def get_overview(self, user: dict[str, Any], company_id: int) -> dict[str, Any]:
        self._ensure_company_access(user, company_id)

        invoices_result = (
            self.supabase.table('invoices')
            .select('id, total, status, issue_date, due_date, overdue_policy')
            .eq('company_id', company_id)
            .execute()
        )
        invoices = invoices_result.data or []
        invoice_ids = [int(invoice['id']) for invoice in invoices]

        recent_invoices_result = (
            self.supabase.table('invoices')
            .select(
                '''
                id, invoice_number, issue_date, due_date, total, status, overdue_policy,
                customers:customer_id(id, name),
                branches:branch_id(id, name)
                '''
            )
            .eq('company_id', company_id)
            .order('issue_date', desc=True)
            .order('id', desc=True)
            .limit(6)
            .execute()
        )
        recent_invoices = recent_invoices_result.data or []

        payments_result = (
            self.supabase.table('payments')
            .select('invoice_id, amount, payment_date, payment_method')
            .eq('company_id', company_id)
            .eq('status', 'applied')
            .execute()
        )
        payments = payments_result.data or []
        payment_totals = self._get_payment_totals_by_invoice_ids(payments)

        adjustment_rows = []
        if invoice_ids:
            adjustment_result = (
                self.supabase.table('credit_notes')
                .select('invoice_id, amount')
                .in_('invoice_id', invoice_ids)
                .execute()
            )
            adjustment_rows = adjustment_result.data or []
        adjustment_summaries = summarize_adjustment_notes(adjustment_rows, _to_decimal)

        customers_result = (
            self.supabase.table('customers')
            .select('id, customer_type')
            .eq('company_id', company_id)
            .eq('is_active', True)
            .execute()
        )
        customers = customers_result.data or []

        products_result = (
            self.supabase.table('products')
            .select('id, type, price, stock, min_stock, track_stock')
            .eq('company_id', company_id)
            .eq('is_active', True)
            .execute()
        )
        products = products_result.data or []

        today = date.today()
        first_of_month = today.replace(day=1).isoformat()
        total_collected = sum((_to_decimal(payment.get('amount')) for payment in payments), Decimal('0.00'))

        overview = {
            'invoices': {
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
            },
            'customers': {
                'total': len(customers),
                'individuals': sum(1 for customer in customers if customer.get('customer_type') == 'persona'),
                'companies': sum(1 for customer in customers if customer.get('customer_type') != 'persona'),
            },
            'products': {
                'total_products': len(products),
                'physical_products': sum(1 for product in products if product.get('type') == 'producto'),
                'services': sum(1 for product in products if product.get('type') == 'servicio'),
                'inventory_value': float(sum((_to_decimal(product.get('price')) * _to_decimal(product.get('stock'))) for product in products if product.get('type') == 'producto')),
                'low_stock': sum(
                    1 for product in products
                    if (
                        product.get('type') == 'producto'
                        and product.get('track_stock')
                        and float(product.get('min_stock') or 0) > 0
                        and float(product.get('stock') or 0) <= float(product.get('min_stock') or 0)
                    )
                ),
            },
            'payments': {
                'total_payments': len(payments),
                'total_collected': float(total_collected),
                'payments_today_count': sum(1 for payment in payments if str(payment.get('payment_date') or '').startswith(today.isoformat())),
                'payments_today_total': float(sum((_to_decimal(payment.get('amount')) for payment in payments if str(payment.get('payment_date') or '').startswith(today.isoformat())), Decimal('0.00'))),
                'payments_this_month_total': float(sum((_to_decimal(payment.get('amount')) for payment in payments if str(payment.get('payment_date') or '').startswith(today.isoformat()[:7])), Decimal('0.00'))),
                'average_payment': float((total_collected / Decimal(len(payments))).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)) if payments else 0.0,
                'open_receivables': 0,
                'outstanding_balance': 0.0,
            },
        }

        for invoice in invoices:
            metrics = self._resolve_invoice_metrics(invoice, payment_totals, adjustment_summaries)
            status = metrics['status']
            if status == InvoiceStatus.PENDING:
                overview['invoices']['pending'] += 1
            elif status == InvoiceStatus.PAID:
                overview['invoices']['paid'] += 1
            elif status == InvoiceStatus.OVERDUE:
                overview['invoices']['overdue'] += 1
            elif status == InvoiceStatus.VOIDED:
                overview['invoices']['voided'] += 1

            if status != InvoiceStatus.VOIDED:
                overview['invoices']['total_billed'] += float(metrics['net_total'])
                overview['invoices']['total_pending'] += float(metrics['pending_balance'])
                overview['invoices']['total_collected'] += float(metrics['total_paid'])

                if metrics['pending_balance'] > 0:
                    overview['payments']['open_receivables'] += 1
                    overview['payments']['outstanding_balance'] += float(metrics['pending_balance'])

                if str(invoice.get('issue_date') or '') >= first_of_month:
                    overview['invoices']['month_invoices'] += 1
                    overview['invoices']['month_total'] += float(metrics['net_total'])

        normalized_recent_invoices = []
        for invoice in recent_invoices:
            metrics = self._resolve_invoice_metrics(invoice, payment_totals, adjustment_summaries)
            normalized_recent_invoices.append({
                **invoice,
                'status': metrics['status'],
                'net_total': float(metrics['net_total']),
                'total_paid': float(metrics['total_paid']),
                'pending_balance': float(metrics['pending_balance']),
                'credit_notes_total': float(metrics['credit_notes_total']),
                'debit_notes_total': float(metrics['debit_notes_total']),
            })

        return {
            'overview': overview,
            'recentInvoices': normalized_recent_invoices,
        }


@dashboard_bp.route('/dashboard/overview', methods=['GET'])
@token_required
def dashboard_overview():
    try:
        company_id = request.args.get('company_id', type=int)
        if not company_id:
            return jsonify({'success': False, 'error': 'company_id is required'}), 400

        controller = DashboardController()
        payload = controller.get_overview(request.user, company_id)
        return jsonify({'success': True, 'data': payload}), 200
    except PermissionError as error:
        return jsonify({'success': False, 'error': str(error)}), 403
    except Exception as error:
        print(f'Error dashboard_overview: {error}')
        import traceback

        traceback.print_exc()
        return jsonify({'success': False, 'error': str(error)}), 500
