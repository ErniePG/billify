"""
Helpers para terminos de pago y estados de facturas.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from app.utils.constants import InvoiceStatus

MAX_PAYMENT_TERMS_DAYS = 365
AUTO_CANCEL_REASON = 'Factura anulada automaticamente por vencimiento'


class InvoiceOverduePolicies:
    """
    Politicas soportadas cuando una factura vence con balance pendiente.
    """

    MARK_OVERDUE = 'mark_overdue'
    AUTO_CANCEL = 'auto_cancel'
    ALL = [MARK_OVERDUE, AUTO_CANCEL]


def _to_decimal(value: Any) -> Decimal:
    try:
        return Decimal(str(value or 0))
    except Exception:
        return Decimal('0')


def _parse_date(value: Any) -> date | None:
    if value is None or value == '':
        return None

    if isinstance(value, datetime):
        return value.date()

    if isinstance(value, date):
        return value

    text = str(value).strip()
    if not text:
        return None

    base_text = text.split('T', 1)[0].split(' ', 1)[0]
    try:
        return date.fromisoformat(base_text)
    except ValueError:
        return None


def normalize_payment_terms_days(value: Any, fallback: Any = 0) -> int:
    """
    Normaliza dias de credito a un entero entre 0 y 365.
    """

    try:
        parsed = int(value)
    except (TypeError, ValueError):
        try:
            parsed = int(fallback)
        except (TypeError, ValueError):
            parsed = 0

    return max(0, min(parsed, MAX_PAYMENT_TERMS_DAYS))


def normalize_overdue_policy(
    value: Any,
    fallback: str = InvoiceOverduePolicies.MARK_OVERDUE,
) -> str:
    """
    Acepta solo las politicas conocidas y devuelve un fallback seguro.
    """

    text = str(value or '').strip().lower()
    if text in InvoiceOverduePolicies.ALL:
        return text

    fallback_text = str(fallback or '').strip().lower()
    if fallback_text in InvoiceOverduePolicies.ALL:
        return fallback_text

    return InvoiceOverduePolicies.MARK_OVERDUE


def describe_payment_condition(payment_terms_days: Any) -> str:
    normalized_days = normalize_payment_terms_days(payment_terms_days)

    if normalized_days <= 0:
        return 'Pago inmediato contra entrega.'
    if normalized_days == 1:
        return 'Pago a 1 dia calendario desde la fecha de emision.'
    return f'Pago a {normalized_days} dias calendario desde la fecha de emision.'


def describe_overdue_policy(policy: Any) -> str:
    normalized_policy = normalize_overdue_policy(policy)
    if normalized_policy == InvoiceOverduePolicies.AUTO_CANCEL:
        return (
            'Si no se recibe el pago dentro del plazo acordado, '
            'la factura se cancelara automaticamente y no admitira nuevos cobros.'
        )

    return (
        'Si no se recibe el pago dentro del plazo acordado, '
        'la factura pasara a estado vencida hasta regularizarse.'
    )


def build_invoice_terms_text(
    payment_terms_days: Any,
    overdue_policy: Any,
    extra_terms: Any = '',
) -> str:
    """
    Construye el texto final de terminos de la factura.
    """

    parts = [
        describe_payment_condition(payment_terms_days),
        describe_overdue_policy(overdue_policy),
    ]

    cleaned_extra_terms = str(extra_terms or '').strip()
    if cleaned_extra_terms:
        parts.append(cleaned_extra_terms)

    return ' '.join(parts).strip()


def calculate_due_date(issue_date: Any, payment_terms_days: Any = 0) -> str:
    """
    Calcula la fecha de vencimiento a partir de la fecha de emision.
    """

    issue = _parse_date(issue_date) or date.today()
    days = normalize_payment_terms_days(payment_terms_days)
    return (issue + timedelta(days=days)).isoformat()


def resolve_invoice_status(
    total_due: Any,
    total_paid: Any,
    due_date: Any,
    current_status: str | None = None,
    overdue_policy: str | None = None,
    today: Any = None,
) -> str:
    """
    Determina el estado efectivo de una factura.
    """

    current = str(current_status or '').strip().lower()
    if current in {InvoiceStatus.VOIDED, 'anulada'}:
        return InvoiceStatus.VOIDED

    normalized_total_due = max(_to_decimal(total_due), Decimal('0'))
    normalized_total_paid = max(_to_decimal(total_paid), Decimal('0'))

    if normalized_total_due == Decimal('0') or normalized_total_paid >= normalized_total_due:
        return InvoiceStatus.PAID

    due_date_value = _parse_date(due_date)
    today_value = _parse_date(today) or date.today()

    if due_date_value and due_date_value < today_value:
        if normalize_overdue_policy(overdue_policy) == InvoiceOverduePolicies.AUTO_CANCEL:
            return InvoiceStatus.VOIDED
        return InvoiceStatus.OVERDUE

    if normalized_total_paid > Decimal('0'):
        return InvoiceStatus.PARTIAL

    return InvoiceStatus.PENDING
