"""
Servicio de Pagos (Payment Service)
Maneja el registro y gestión de pagos de facturas.
Implementa RF-14 y RF-15 del proyecto Billify.
Trabaja con la tabla payments (antes pagos).
"""

import os
from datetime import date
from supabase import create_client


def get_supabase_client():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
    return create_client(url, key)


class PaymentService:
    """
    Servicio de registro y gestión de pagos.
    Soporta pagos parciales y múltiples métodos de pago.
    """

    # Métodos de pago válidos (igual que antes, los valores no cambiaron)
    VALID_METHODS = ['efectivo', 'tarjeta', 'transferencia', 'cheque']

    def __init__(self):
        self.supabase = get_supabase_client()

    def get_invoice(self, invoice_id):
        """Obtiene una factura por ID desde la tabla invoices (antes facturas)."""
        result = self.supabase.table('invoices') \
            .select('*') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not result.data:
            raise ValueError('Invoice not found')

        return result.data

    def get_invoice_payments(self, invoice_id):
        """
        Retorna todos los pagos de una factura.
        Usa payments (antes pagos), campo invoice_id (antes factura_id).
        """
        result = self.supabase.table('payments') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .eq('status', 'aplicado') \
            .order('payment_date', desc=False) \
            .execute()

        return result.data or []

    def get_total_paid(self, invoice_id):
        """Calcula el total pagado de una factura."""
        payments = self.get_invoice_payments(invoice_id)
        # amount en lugar de monto
        return sum(float(p.get('amount', 0)) for p in payments)

    def register_payment(self, user, data):
        """
        Registra un pago para una factura.
        Soporta pagos parciales (RF-14).

        Args:
            data: {
                invoice_id, company_id, customer_id,
                amount,             # amount (antes monto)
                payment_method,     # payment_method (antes metodo_pago)
                payment_reference,  # payment_reference (antes referencia_pago)
                payment_date,       # payment_date (antes fecha_pago)
                notes               # notes (antes notas)
            }
        """
        required = ['invoice_id', 'company_id', 'amount', 'payment_method']
        for field in required:
            if field not in data:
                raise ValueError(f'Required field: {field}')

        # Validar método de pago
        if data['payment_method'] not in self.VALID_METHODS:
            raise ValueError(f'Invalid payment method. Valid: {", ".join(self.VALID_METHODS)}')

        # Validar monto
        amount = float(data['amount'])
        if amount <= 0:
            raise ValueError('Payment amount must be greater than 0')

        # Obtener factura
        invoice = self.get_invoice(data['invoice_id'])

        # Verificar que la factura no esté anulada — status (antes estado)
        if invoice['status'] == 'voided':
            raise ValueError('Cannot register payment for a voided invoice')

        # Verificar que no esté completamente pagada
        if invoice['status'] == 'pagada':
            raise ValueError('Invoice is already fully paid')

        # Calcular balance pendiente
        total_paid = self.get_total_paid(data['invoice_id'])
        invoice_total = float(invoice['total'])
        pending = invoice_total - total_paid

        if amount > pending:
            raise ValueError(
                f'Payment amount (RD$ {amount:,.2f}) exceeds pending balance '
                f'(RD$ {pending:,.2f})'
            )

        # Insertar pago en payments (antes pagos)
        payment_data = {
            'company_id': data['company_id'],       # company_id (antes empresa_id)
            'invoice_id': data['invoice_id'],        # invoice_id (antes factura_id)
            'customer_id': data.get('customer_id', invoice.get('customer_id')),
            'amount': amount,                        # amount (antes monto)
            'payment_method': data['payment_method'],# payment_method (antes metodo_pago)
            'payment_reference': data.get('payment_reference', ''),
            'payment_date': data.get('payment_date', date.today().isoformat()),
            'status': 'aplicado',                   # status (antes estado)
            'notes': data.get('notes', ''),         # notes (antes notas)
            'created_by': user['id']
        }

        result = self.supabase.table('payments').insert(payment_data).execute()
        if not result.data:
            raise Exception('Error registering payment')

        payment = result.data[0]

        # Actualizar estado de la factura según el pago
        new_total_paid = total_paid + amount
        new_status = self._calculate_invoice_status(invoice_total, new_total_paid)

        self.supabase.table('invoices').update({
            'status': new_status  # status (antes estado)
        }).eq('id', data['invoice_id']).execute()

        return payment

    def _calculate_invoice_status(self, total, total_paid):
        """
        Determina el nuevo estado de la factura según el total pagado.
        Los valores de status no cambiaron con la migración.
        """
        if total_paid >= total:
            return 'pagada'
        elif total_paid > 0:
            return 'parcial'
        else:
            return 'pendiente'

    def get_receivables(self, company_id):
        """
        Retorna cuentas por cobrar de una empresa (RF-15).
        Facturas pendientes o parciales de payments (antes pagos).
        """
        result = self.supabase.table('invoices') \
            .select('''
                id, invoice_number, issue_date, due_date, total, status,
                customers:customer_id(id, name, email, phone)
            ''') \
            .eq('company_id', company_id) \
            .in_('status', ['pendiente', 'parcial', 'vencida']) \
            .order('due_date') \
            .execute()

        invoices = result.data or []

        # Calcular balance pendiente por factura
        receivables = []
        for invoice in invoices:
            total_paid = self.get_total_paid(invoice['id'])
            pending = float(invoice['total']) - total_paid

            receivables.append({
                **invoice,
                'total_paid': total_paid,
                'pending_balance': pending
            })

        return receivables

    def get_payments_by_company(self, company_id, date_from=None, date_to=None):
        """
        Lista todos los pagos de una empresa con filtros de fecha.
        """
        query = self.supabase.table('payments') \
            .select('''
                *,
                customers:customer_id(name),
                invoices:invoice_id(invoice_number)
            ''') \
            .eq('company_id', company_id) \
            .eq('status', 'aplicado')

        if date_from:
            query = query.gte('payment_date', date_from)
        if date_to:
            query = query.lte('payment_date', date_to)

        result = query.order('payment_date', desc=True).execute()
        return result.data or []