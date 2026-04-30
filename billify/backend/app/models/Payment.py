"""
Payment model for the payments table.
"""

from __future__ import annotations

from decimal import Decimal
from typing import Any

from app.models.BaseModel import BaseModel


class Payment(BaseModel):
    """
    Modelo oficial para la tabla payments.
    """

    TABLE_NAME = 'payments'

    STATUS_APPLIED = 'applied'
    STATUS_CANCELLED = 'cancelled'

    ALLOWED_CREATE = [
        'company_id',
        'customer_id',
        'invoice_id',
        'amount',
        'payment_method',
        'payment_source',
        'currency',
        'base_currency',
        'exchange_rate',
        'amount_base',
        'payment_reference',
        'external_reference',
        'external_session_id',
        'payment_date',
        'status',
        'notes',
        'provider_payload',
        'created_by',
    ]

    ALLOWED_UPDATE = [
        'payment_reference',
        'payment_date',
        'status',
        'currency',
        'base_currency',
        'exchange_rate',
        'amount_base',
        'notes',
        'provider_payload',
    ]

    def _apply_filters(self, query: Any, filters: dict[str, Any] | None = None) -> Any:
        """
        Aplica filtros opcionales a la consulta base.
        """
        if not filters:
            return query

        if filters.get('invoice_id'):
            query = query.eq('invoice_id', filters['invoice_id'])
        if filters.get('customer_id'):
            query = query.eq('customer_id', filters['customer_id'])
        if filters.get('payment_method'):
            query = query.eq('payment_method', filters['payment_method'])
        if filters.get('status'):
            query = query.eq('status', filters['status'])
        if filters.get('date_from'):
            query = query.gte('payment_date', filters['date_from'])
        if filters.get('date_to'):
            query = query.lte('payment_date', filters['date_to'])

        return query

    def _filter_search(self, payments: list[dict[str, Any]], search: str | None) -> list[dict[str, Any]]:
        """
        Filtra por texto libre sobre referencia, factura o cliente.
        """
        if not search:
            return payments

        term = str(search).strip().lower()
        if not term:
            return payments

        filtered: list[dict[str, Any]] = []
        for payment in payments:
            customer = payment.get('customers') or {}
            invoice = payment.get('invoices') or {}

            haystack = ' '.join(
                [
                    str(payment.get('payment_reference') or ''),
                    str(customer.get('name') or ''),
                    str(customer.get('id_number') or ''),
                    str(invoice.get('invoice_number') or ''),
                ]
            ).lower()

            if term in haystack:
                filtered.append(payment)

        return filtered

    def get_by_company(
        self,
        company_id: int,
        filters: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        """
        Retorna pagos de una empresa con relaciones utiles.
        """
        query = (
            self._table()
            .select(
                '''
                *,
                customers:customer_id(id, name, id_number),
                invoices:invoice_id(id, invoice_number, total, gross_total, currency, base_currency, exchange_rate, status, issue_date, due_date),
                users:created_by(first_name, last_name, email)
                '''
            )
            .eq('company_id', company_id)
        )

        query = self._apply_filters(query, filters)
        result = query.order('payment_date', desc=True).order('id', desc=True).execute()
        payments = result.data or []

        search = filters.get('search') if filters else None
        return self._filter_search(payments, search)

    def get_by_id_with_relations(self, payment_id: int) -> dict[str, Any] | None:
        """
        Retorna un pago con relaciones de cliente, factura y usuario.
        """
        result = (
            self._table()
            .select(
                '''
                *,
                customers:customer_id(id, name, id_number, email, phone),
                invoices:invoice_id(id, invoice_number, total, gross_total, currency, base_currency, exchange_rate, status, issue_date, due_date),
                users:created_by(first_name, last_name, email)
                '''
            )
            .eq('id', payment_id)
            .single()
            .execute()
        )
        return result.data

    def get_by_invoice(self, invoice_id: int) -> list[dict[str, Any]]:
        """
        Retorna pagos de una factura ordenados por fecha.
        """
        result = (
            self._table()
            .select(
                '''
                *,
                customers:customer_id(id, name, id_number),
                invoices:invoice_id(id, invoice_number, total, gross_total, currency, base_currency, exchange_rate, status),
                users:created_by(first_name, last_name, email)
                '''
            )
            .eq('invoice_id', invoice_id)
            .order('payment_date', desc=False)
            .order('id', desc=False)
            .execute()
        )
        return result.data or []

    def get_applied_totals_by_invoice_ids(
        self,
        invoice_ids: list[int],
        amount_field: str = 'amount',
    ) -> dict[int, Decimal]:
        """
        Suma los pagos aplicados por factura para calculos de balance.
        """
        if not invoice_ids:
            return {}

        result = (
            self._table()
            .select('invoice_id, amount, amount_base')
            .in_('invoice_id', invoice_ids)
            .eq('status', self.STATUS_APPLIED)
            .execute()
        )

        totals: dict[int, Decimal] = {}
        for item in result.data or []:
            invoice_id = int(item['invoice_id'])
            amount = Decimal(str(item.get(amount_field) or item.get('amount') or 0))
            totals[invoice_id] = totals.get(invoice_id, Decimal('0')) + amount

        return totals

    def get_total_applied_for_invoice(self, invoice_id: int, amount_field: str = 'amount') -> Decimal:
        """
        Retorna el total aplicado de una factura.
        """
        totals = self.get_applied_totals_by_invoice_ids([invoice_id], amount_field=amount_field)
        return totals.get(invoice_id, Decimal('0'))

    def get_by_external_reference(self, external_reference: str | None) -> dict[str, Any] | None:
        """
        Busca un pago por referencia externa del gateway.
        """
        if not external_reference:
            return None

        result = (
            self._table()
            .select('*')
            .eq('external_reference', external_reference)
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    def get_by_external_session_id(self, external_session_id: str | None) -> dict[str, Any] | None:
        """
        Busca un pago por session id externo.
        """
        if not external_session_id:
            return None

        result = (
            self._table()
            .select('*')
            .eq('external_session_id', external_session_id)
            .limit(1)
            .execute()
        )
        return result.data[0] if result.data else None

    def create_payment(self, data: dict[str, Any]) -> dict[str, Any] | None:
        """
        Crea un pago filtrando solo campos permitidos.
        """
        payment_data = self._filter_allowed_fields(data, self.ALLOWED_CREATE)
        payment_data.setdefault('status', self.STATUS_APPLIED)
        payment_data.setdefault('payment_source', 'manual')
        payment_data.setdefault('provider_payload', {})
        return self.create(payment_data)

    def update_payment(self, payment_id: int, data: dict[str, Any]) -> dict[str, Any] | None:
        """
        Actualiza solo campos permitidos del pago.
        """
        update_data = self._filter_allowed_fields(data, self.ALLOWED_UPDATE)
        if not update_data:
            raise ValueError('No valid fields to update')
        return self.update(payment_id, update_data)

