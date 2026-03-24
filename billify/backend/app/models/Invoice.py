"""
Modelo de Factura (Invoice)
Encapsula el acceso a datos de la tabla 'invoices' (antes 'facturas').
"""

from app.models.BaseModel import BaseModel
from datetime import date


class Invoice(BaseModel):
    """
    Modelo para la tabla invoices.
    Columnas migradas:
      - empresa_id         → company_id
      - sucursal_id        → branch_id
      - cliente_id         → customer_id
      - numero_factura     → invoice_number
      - fecha_emision      → issue_date
      - fecha_vencimiento  → due_date
      - descuento_porcentaje → discount_percent
      - descuento_monto    → discount_amount
      - itbis              → tax_amount
      - notas              → notes
      - terminos_condiciones → terms
      - estado             → status
      - motivo_anulacion   → void_reason
      - fecha_anulacion    → void_date
      - anulada_por        → voided_by
    """

    TABLE_NAME = 'invoices'

    # Estados válidos — los valores no cambiaron, solo el nombre del campo (status)
    STATUS_PENDING = 'pendiente'
    STATUS_PAID = 'pagada'
    STATUS_PARTIAL = 'parcial'
    STATUS_OVERDUE = 'vencida'
    STATUS_VOIDED = 'voided'

    def get_by_company(self, company_id, filters=None):
        """
        Retorna facturas de una empresa con filtros opcionales.
        Incluye relaciones con customers y branches.
        """
        query = self._table() \
            .select('''
                *,
                customers:customer_id(id, name, id_number),
                branches:branch_id(id, name)
            ''') \
            .eq('company_id', company_id)

        if filters:
            if filters.get('branch_id'):
                query = query.eq('branch_id', filters['branch_id'])
            if filters.get('customer_id'):
                query = query.eq('customer_id', filters['customer_id'])
            if filters.get('status'):
                # status (antes estado)
                query = query.eq('status', filters['status'])
            if filters.get('date_from'):
                # issue_date (antes fecha_emision)
                query = query.gte('issue_date', filters['date_from'])
            if filters.get('date_to'):
                query = query.lte('issue_date', filters['date_to'])
            if filters.get('search'):
                # invoice_number (antes numero_factura)
                query = query.ilike('invoice_number', f'%{filters["search"]}%')

        result = query.order('issue_date', desc=True).order('id', desc=True).execute()
        return result.data or []

    def get_with_items(self, invoice_id):
        """
        Retorna una factura con todos sus detalles e ítems.
        Incluye invoice_items (antes facturas_items).
        """
        result = self._table() \
            .select('''
                *,
                customers:customer_id(*),
                branches:branch_id(*),
                companies:company_id(*)
            ''') \
            .eq('id', invoice_id) \
            .single() \
            .execute()

        if not result.data:
            return None

        invoice = result.data

        # Obtener ítems desde invoice_items, ordenados por sort_order
        items = self.supabase.table('invoice_items') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .order('sort_order') \
            .execute()

        invoice['items'] = items.data or []

        # Obtener notas de crédito desde credit_notes (antes notas_credito)
        credit_notes = self.supabase.table('credit_notes') \
            .select('*') \
            .eq('invoice_id', invoice_id) \
            .execute()

        invoice['credit_notes'] = credit_notes.data or []

        return invoice

    def create_invoice(self, data: dict):
        """Crea una factura con todos sus campos."""
        return self.create(data)

    def update_status(self, invoice_id, new_status):
        """Actualiza el estado de una factura. status (antes estado)."""
        return self.update(invoice_id, {'status': new_status})

    def void_invoice(self, invoice_id, void_reason, voided_by, void_date=None):
        """
        Anula una factura.
        Campos migrados: void_reason, void_date, voided_by.
        El trigger restore_product_stock se ejecuta automáticamente.
        """
        from datetime import datetime
        return self.update(invoice_id, {
            'status': self.STATUS_VOIDED,
            'void_reason': void_reason,
            'void_date': void_date or datetime.now().isoformat(),
            'voided_by': voided_by
        })

    def get_stats(self, company_id):
        """Retorna estadísticas de facturas de una empresa."""
        result = self._table() \
            .select('id, total, status, issue_date') \
            .eq('company_id', company_id) \
            .execute()

        invoices = result.data or []
        first_of_month = date.today().replace(day=1).isoformat()

        return {
            'total_invoices': len(invoices),
            'pending': sum(1 for f in invoices if f['status'] == self.STATUS_PENDING),
            'paid': sum(1 for f in invoices if f['status'] == self.STATUS_PAID),
            'overdue': sum(1 for f in invoices if f['status'] == self.STATUS_OVERDUE),
            'voided': sum(1 for f in invoices if f['status'] == self.STATUS_VOIDED),
            'total_billed': sum(
                float(f['total']) for f in invoices if f['status'] != self.STATUS_VOIDED
            ),
            'total_pending': sum(
                float(f['total']) for f in invoices
                if f['status'] in [self.STATUS_PENDING, self.STATUS_OVERDUE, self.STATUS_PARTIAL]
            ),
            'total_collected': sum(
                float(f['total']) for f in invoices if f['status'] == self.STATUS_PAID
            ),
            'month_invoices': len([
                f for f in invoices
                if f.get('issue_date', '') >= first_of_month
                and f['status'] != self.STATUS_VOIDED
            ]),
            'month_total': sum(
                float(f['total']) for f in invoices
                if f.get('issue_date', '') >= first_of_month
                and f['status'] != self.STATUS_VOIDED
            )
        }

    def number_exists(self, invoice_number, company_id):
        """
        Verifica si ya existe una factura con ese número.
        invoice_number (antes numero_factura).
        """
        result = self._table() \
            .select('id') \
            .eq('invoice_number', invoice_number) \
            .eq('company_id', company_id) \
            .execute()
        return bool(result.data)