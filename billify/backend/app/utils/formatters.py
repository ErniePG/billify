"""
Utilidades de Formateo (Formatters)
Funciones auxiliares para formatear datos de la nueva BD migrada.
"""

from datetime import datetime, date, timedelta


def format_currency(amount, currency='RD$'):
    """
    Formatea un número como moneda dominicana.
    
    Args:
        amount: Valor numérico
        currency: Prefijo de moneda
    Returns:
        str: "RD$ 1,250.00"
    """
    try:
        return f"{currency} {float(amount):,.2f}"
    except (ValueError, TypeError):
        return f"{currency} 0.00"


def format_date(date_value, format_str='%d/%m/%Y'):
    """
    Formatea una fecha en formato dominicano.
    
    Args:
        date_value: str ISO o objeto date/datetime
        format_str: Formato de salida
    Returns:
        str formateada
    """
    if not date_value:
        return ''
    try:
        if isinstance(date_value, str):
            date_value = datetime.fromisoformat(date_value.split('T')[0]).date()
        return date_value.strftime(format_str)
    except (ValueError, AttributeError):
        return str(date_value)


def calculate_due_date(issue_date, credit_days=30):
    """
    Calcula la fecha de vencimiento de una factura.
    Usa credit_days (antes dias_credito en customers).
    
    Args:
        issue_date: Fecha de emisión (issue_date en invoices)
        credit_days: Días de crédito del cliente (credit_days en customers)
    Returns:
        str ISO de la fecha de vencimiento (due_date en invoices)
    """
    if isinstance(issue_date, str):
        issue_dt = datetime.fromisoformat(issue_date.split('T')[0]).date()
    else:
        issue_dt = issue_date

    return (issue_dt + timedelta(days=credit_days)).isoformat()


def format_invoice_number(prefix, number):
    """
    Formatea el número de factura.
    Ejemplo: B01-00000001
    
    Args:
        prefix: Prefijo de la secuencia (prefix en invoice_sequences)
        number: Número correlativo (current_number en invoice_sequences)
    Returns:
        str: "B01-00000001"
    """
    return f"{prefix}-{str(number).zfill(8)}"


def format_id_number(id_number, id_type='cedula'):
    """
    Formatea un número de identificación dominicano.
    
    Args:
        id_number: Número sin formato
        id_type: 'cedula' o 'rnc' (id_type en customers, antes tipo_identificacion)
    Returns:
        str formateado
    """
    if not id_number:
        return ''

    clean = str(id_number).replace('-', '').replace(' ', '')

    if id_type == 'cedula' and len(clean) == 11:
        # Formato: 000-0000000-0
        return f"{clean[:3]}-{clean[3:10]}-{clean[10]}"
    elif id_type == 'rnc':
        if len(clean) == 9:
            # Formato: 000-00000-0
            return f"{clean[:3]}-{clean[3:8]}-{clean[8]}"
        elif len(clean) == 11:
            return f"{clean[:3]}-{clean[3:8]}-{clean[8:11]}"

    return id_number


def format_invoice_for_pdf(invoice):
    """
    Prepara los datos de una factura para generar PDF.
    Mapea los nuevos nombres de columna a etiquetas legibles en español.
    
    Args:
        invoice: Diccionario de factura con la nueva estructura migrada
    Returns:
        dict con datos formateados para PDF
    """
    customer = invoice.get('customers', {})
    company = invoice.get('companies', {})
    branch = invoice.get('branches', {})
    items = invoice.get('items', [])

    # Formatear ítems con los nuevos nombres
    formatted_items = []
    for item in items:
        formatted_items.append({
            'codigo': item.get('product_code', ''),       # product_code
            'nombre': item.get('product_name', ''),       # product_name
            'cantidad': float(item.get('quantity', 0)),   # quantity
            'precio_unitario': float(item.get('unit_price', 0)),  # unit_price
            'descuento': float(item.get('discount_amount', 0)),   # discount_amount
            'itbis': float(item.get('tax_amount', 0)),    # tax_amount
            'total': float(item.get('total', 0))
        })

    return {
        # Datos de la empresa — companies con nuevos campos
        'empresa': {
            'nombre': company.get('legal_name', ''),    # legal_name
            'rnc': company.get('rnc', ''),
            'direccion': company.get('address', ''),    # address
            'telefono': company.get('phone', ''),       # phone
            'email': company.get('email', ''),
            'logo_url': company.get('logo_url', '')
        },
        # Datos del cliente — customers con nuevos campos
        'cliente': {
            'nombre': customer.get('name', ''),         # name
            'identificacion': customer.get('id_number', ''),   # id_number
            'tipo_id': customer.get('id_type', ''),     # id_type
            'direccion': customer.get('address', ''),   # address
            'telefono': customer.get('phone', ''),      # phone
            'email': customer.get('email', '')
        },
        # Datos de la factura con nuevos nombres
        'factura': {
            'numero': invoice.get('invoice_number', ''),       # invoice_number
            'fecha_emision': format_date(invoice.get('issue_date', '')),   # issue_date
            'fecha_vencimiento': format_date(invoice.get('due_date', '')), # due_date
            'estado': invoice.get('status', ''),               # status
            'sucursal': branch.get('name', ''),                # branches.name
        },
        # Totales con nuevos nombres
        'totales': {
            'subtotal': float(invoice.get('subtotal', 0)),
            'itbis': float(invoice.get('tax_amount', 0)),      # tax_amount
            'descuento': float(invoice.get('discount_amount', 0)),
            'total': float(invoice.get('total', 0))
        },
        'items': formatted_items,
        'notas': invoice.get('notes', ''),                     # notes
        'terminos': invoice.get('terms', '')                   # terms
    }


def format_payment_method(method):
    """Retorna etiqueta legible del método de pago."""
    labels = {
        'efectivo': 'Efectivo',
        'tarjeta': 'Tarjeta',
        'transferencia': 'Transferencia Bancaria',
        'cheque': 'Cheque'
    }
    return labels.get(method, method.title() if method else '')


def format_invoice_status(status):
    """Retorna etiqueta legible del estado de la factura."""
    labels = {
        'pendiente': 'Pendiente',
        'pagada': 'Pagada',
        'parcial': 'Pago Parcial',
        'vencida': 'Vencida',
        'voided': 'Anulada',
        'anulada': 'Anulada'
    }
    return labels.get(status, status.title() if status else '')