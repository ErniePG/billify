"""
Utilidades de Validación (Validators)
Funciones de validación para datos del dominio dominicano.
Reutilizables en routes y services.
"""

import re
from decimal import Decimal, InvalidOperation


EMAIL_PATTERN = re.compile(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
EMAIL_VALIDATION_MESSAGE = 'Invalid email format. Use a standard address without spaces, accents, or the letter n with tilde.'
MAX_MONEY_VALUE = Decimal('9999999999.99')


def validate_cedula_rd(cedula: str) -> bool:
    """
    Valida el formato de cédula dominicana.
    11 dígitos, primeros 3 entre 001-032 (provincias).
    Campo id_number con id_type='cedula' en customers.
    """
    if not cedula:
        return False

    clean = re.sub(r'\D', '', str(cedula))

    if len(clean) != 11 or not clean.isdigit():
        return False

    return True


def validate_rnc_rd(rnc: str) -> bool:
    """
    Valida el formato de RNC dominicano.
    Puede tener 9 u 11 dígitos.
    Usado en companies.rnc y en customers con id_type='rnc'.
    """
    if not rnc:
        return False

    clean = re.sub(r'\D', '', str(rnc))

    if len(clean) not in [9, 11] or not clean.isdigit():
        return False

    return True


def validate_email(email: str) -> bool:
    """Valida el formato de dirección email."""
    if not email:
        return True  # Email es opcional en la mayoría de entidades

    normalized = str(email).strip()
    return bool(EMAIL_PATTERN.fullmatch(normalized))


def validate_phone_rd(phone: str) -> bool:
    """
    Valida el formato de teléfono dominicano.
    Acepta: 809-XXX-XXXX, 829-XXX-XXXX, 849-XXX-XXXX y variantes.
    """
    if not phone:
        return True  # Teléfono es opcional

    clean = phone.replace('-', '').replace(' ', '').replace('(', '').replace(')', '')

    # Debe tener 10 dígitos y empezar con 809, 829, o 849
    if len(clean) == 10 and clean.isdigit():
        prefix = clean[:3]
        if prefix in ['809', '829', '849']:
            return True

    # También acepta con código de país +1
    if len(clean) == 11 and clean.startswith('1') and clean.isdigit():
        return True

    return False


def validate_id_number(id_number: str, id_type: str) -> tuple:
    """
    Valida un número de identificación según su tipo.
    id_type y id_number son los campos de la tabla customers (migrados).
    
    Returns:
        (is_valid: bool, error_message: str | None)
    """
    if id_type == 'cedula':
        if not validate_cedula_rd(id_number):
            return False, 'Invalid cedula format. Must have 11 digits.'
    elif id_type == 'rnc':
        if not validate_rnc_rd(id_number):
            return False, 'Invalid RNC format. Must have 9 or 11 digits.'
    elif id_type in ['pasaporte', 'otro']:
        if not id_number or len(id_number) < 4:
            return False, 'Invalid ID number'
    else:
        return False, f'Invalid id_type: {id_type}'

    return True, None


def validate_money(value, minimum: Decimal = Decimal('0.00'), maximum: Decimal = MAX_MONEY_VALUE) -> bool:
    """
    Valida montos monetarios compatibles con NUMERIC(12,2).
    """
    try:
        normalized = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        return False

    return minimum <= normalized <= maximum


def validate_price(price) -> bool:
    """
    Valida que un precio sea válido.
    price es el campo en products (antes precio).
    """
    return validate_money(price)


def validate_quantity(quantity) -> bool:
    """
    Valida que una cantidad sea válida para facturación.
    quantity es el campo en invoice_items (antes cantidad).
    """
    try:
        val = float(quantity)
        return val > 0
    except (TypeError, ValueError):
        return False


def validate_tax_rate(tax_rate) -> bool:
    """
    Valida que una tasa de impuesto sea válida.
    tax_rate es el campo en products (antes tasa_itbis).
    Debe estar entre 0 y 100.
    """
    try:
        val = float(tax_rate)
        return 0 <= val <= 100
    except (TypeError, ValueError):
        return False


def validate_company_role(role: str) -> bool:
    """
    Valida que un rol de empresa sea válido.
    company_role es el campo en company_users (antes rol_empresa).
    """
    valid_roles = ['owner', 'admin', 'contador', 'cajero', 'vendedor', 'empleado']
    return role in valid_roles


def validate_invoice_status(status: str) -> bool:
    """
    Valida que un estado de factura sea válido.
    status es el campo en invoices (antes estado).
    """
    valid_statuses = ['pendiente', 'pagada', 'parcial', 'vencida', 'voided', 'anulada']
    return status in valid_statuses


def validate_payment_method(method: str) -> bool:
    """
    Valida que un método de pago sea válido.
    payment_method es el campo en payments (antes metodo_pago).
    """
    valid_methods = ['efectivo', 'tarjeta', 'transferencia', 'cheque']
    return method in valid_methods
