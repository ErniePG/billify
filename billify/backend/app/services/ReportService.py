"""
Servicio de Reportes (Report Service)
Genera reportes de ventas, ingresos y fiscales.
Implementa RF-16 y RF-17 del proyecto Billify.
Trabaja con las tablas migradas: invoices, customers, products, payments.
"""

import os
from datetime import date, datetime
from supabase import create_client


def get_supabase_client():
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY")
    if not url or not key:
        raise ValueError("SUPABASE_URL and SUPABASE_KEY must be set")
    return create_client(url, key)


class ReportService:
    """
    Servicio de generación de reportes.
    Genera datos para reportes de ventas, ingresos y fiscales.
    """

    def __init__(self):
        self.supabase = get_supabase_client()

    def get_sales_report(self, company_id, date_from=None, date_to=None,
                         customer_id=None, branch_id=None):
        """
        Reporte de ventas con filtros (RF-16).
        Usa invoices (antes facturas) con los nuevos nombres de columna.

        Returns:
            dict con facturas y totales del período
        """
        # Construir query sobre invoices (antes facturas)
        query = self.supabase.table('invoices') \
            .select('''
                id, invoice_number, issue_date, due_date,
                subtotal, tax_amount, total, discount_amount, status,
                customers:customer_id(id, name, id_number),
                branches:branch_id(id, name)
            ''') \
            .eq('company_id', company_id) \
            .neq('status', 'voided')  # status (antes estado)

        # Filtros opcionales
        if date_from:
            query = query.gte('issue_date', date_from)  # issue_date (antes fecha_emision)
        if date_to:
            query = query.lte('issue_date', date_to)
        if customer_id:
            query = query.eq('customer_id', customer_id)  # customer_id (antes cliente_id)
        if branch_id:
            query = query.eq('branch_id', branch_id)  # branch_id (antes sucursal_id)

        result = query.order('issue_date', desc=True).execute()
        invoices = result.data or []

        # Calcular totales del período
        total_billed = sum(float(f.get('total', 0)) for f in invoices)
        total_tax = sum(float(f.get('tax_amount', 0)) for f in invoices)  # tax_amount (antes itbis)
        total_discount = sum(float(f.get('discount_amount', 0)) for f in invoices)

        return {
            'invoices': invoices,
            'summary': {
                'total_invoices': len(invoices),
                'total_billed': total_billed,
                'total_tax': total_tax,
                'total_discount': total_discount,
                'period_from': date_from,
                'period_to': date_to
            }
        }

    def get_income_report(self, company_id, date_from=None, date_to=None):
        """
        Reporte de ingresos por período (RF-17).
        Incluye totales de ventas, impuestos y montos pendientes.
        """
        # Todas las facturas del período
        query = self.supabase.table('invoices') \
            .select('id, total, tax_amount, subtotal, status, issue_date') \
            .eq('company_id', company_id)

        if date_from:
            query = query.gte('issue_date', date_from)
        if date_to:
            query = query.lte('issue_date', date_to)

        result = query.execute()
        invoices = result.data or []

        # Separar por estado — status (antes estado)
        active = [f for f in invoices if f['status'] != 'voided']
        paid = [f for f in invoices if f['status'] == 'pagada']
        pending = [f for f in invoices if f['status'] in ['pendiente', 'parcial', 'vencida']]
        voided = [f for f in invoices if f['status'] == 'voided']

        return {
            'summary': {
                'total_billed': sum(float(f['total']) for f in active),
                'total_collected': sum(float(f['total']) for f in paid),
                'total_pending': sum(float(f['total']) for f in pending),
                'total_voided': sum(float(f['total']) for f in voided),
                'total_tax_collected': sum(float(f['tax_amount']) for f in paid),
                'period_from': date_from,
                'period_to': date_to
            },
            'by_status': {
                'paid': len(paid),
                'pending': len(pending),
                'voided': len(voided)
            }
        }

    def get_customer_sales_report(self, company_id, date_from=None, date_to=None):
        """
        Reporte de ventas agrupado por cliente.
        Usa customers (antes clientes), campo name (antes nombre).
        """
        query = self.supabase.table('invoices') \
            .select('''
                id, total, status,
                customers:customer_id(id, name, id_number)
            ''') \
            .eq('company_id', company_id) \
            .neq('status', 'voided')

        if date_from:
            query = query.gte('issue_date', date_from)
        if date_to:
            query = query.lte('issue_date', date_to)

        result = query.execute()
        invoices = result.data or []

        # Agrupar por cliente
        by_customer = {}
        for invoice in invoices:
            customer = invoice.get('customers', {})
            customer_id = customer.get('id', 'unknown')
            # name (antes nombre) en customers
            customer_name = customer.get('name', 'Unknown')

            if customer_id not in by_customer:
                by_customer[customer_id] = {
                    'customer_id': customer_id,
                    'customer_name': customer_name,
                    'id_number': customer.get('id_number', ''),
                    'total_invoices': 0,
                    'total_billed': 0
                }

            by_customer[customer_id]['total_invoices'] += 1
            by_customer[customer_id]['total_billed'] += float(invoice['total'])

        # Ordenar por total facturado
        return sorted(by_customer.values(), key=lambda x: x['total_billed'], reverse=True)

    def get_product_sales_report(self, company_id, date_from=None, date_to=None):
        """
        Reporte de ventas por producto.
        Usa invoice_items (antes facturas_items) con campos:
        product_name (antes nombre_producto), quantity (antes cantidad), total.
        """
        # Obtener facturas del período
        query = self.supabase.table('invoices') \
            .select('id, status, issue_date') \
            .eq('company_id', company_id) \
            .neq('status', 'voided')

        if date_from:
            query = query.gte('issue_date', date_from)
        if date_to:
            query = query.lte('issue_date', date_to)

        invoices_result = query.execute()
        if not invoices_result.data:
            return []

        invoice_ids = [f['id'] for f in invoices_result.data]

        # Obtener ítems de esas facturas desde invoice_items
        items_result = self.supabase.table('invoice_items') \
            .select('product_id, product_name, product_code, quantity, total') \
            .in_('invoice_id', invoice_ids) \
            .execute()

        items = items_result.data or []

        # Agrupar por producto
        by_product = {}
        for item in items:
            product_id = item.get('product_id', 'unknown')
            # product_name (antes nombre_producto)
            product_name = item.get('product_name', 'Unknown')
            # product_code (antes codigo_producto)
            product_code = item.get('product_code', '')

            if product_id not in by_product:
                by_product[product_id] = {
                    'product_id': product_id,
                    'product_name': product_name,
                    'product_code': product_code,
                    'total_quantity': 0,    # quantity (antes cantidad)
                    'total_billed': 0
                }

            by_product[product_id]['total_quantity'] += float(item.get('quantity', 0))
            by_product[product_id]['total_billed'] += float(item.get('total', 0))

        return sorted(by_product.values(), key=lambda x: x['total_billed'], reverse=True)

    def save_report(self, company_id, report_type, generated_by, period_start=None,
                    period_end=None, format_type='pdf', file_url=None):
        """
        Guarda registro de reporte generado en generated_reports (antes reportes_generados).
        Campos migrados: company_id, report_type, period_start, period_end,
        format, file_url, generated_by.
        """
        self.supabase.table('generated_reports').insert({
            'company_id': company_id,          # company_id (antes empresa_id)
            'report_type': report_type,        # report_type (antes tipo_reporte)
            'period_start': period_start,      # period_start (antes periodo_inicio)
            'period_end': period_end,          # period_end (antes periodo_fin)
            'format': format_type,             # format (antes formato)
            'file_url': file_url,              # file_url (antes archivo_url)
            'generated_by': generated_by      # generated_by (antes generado_por)
        }).execute()