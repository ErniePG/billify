from app.utils.constants import InvoiceStatus
from app.utils.invoice_terms import (
    AUTO_CANCEL_REASON,
    InvoiceOverduePolicies,
    build_invoice_terms_text,
    calculate_due_date,
    normalize_overdue_policy,
    normalize_payment_terms_days,
    resolve_invoice_status,
)


def test_normalize_payment_terms_days_clamps_invalid_values():
    assert normalize_payment_terms_days('45') == 45
    assert normalize_payment_terms_days(None, fallback=30) == 30
    assert normalize_payment_terms_days(-10) == 0
    assert normalize_payment_terms_days(999) == 365


def test_normalize_overdue_policy_uses_known_values():
    assert normalize_overdue_policy('auto_cancel') == InvoiceOverduePolicies.AUTO_CANCEL
    assert normalize_overdue_policy('MARK_OVERDUE') == InvoiceOverduePolicies.MARK_OVERDUE
    assert normalize_overdue_policy('unknown', fallback='auto_cancel') == InvoiceOverduePolicies.AUTO_CANCEL


def test_build_invoice_terms_text_includes_extra_terms():
    text = build_invoice_terms_text(30, InvoiceOverduePolicies.MARK_OVERDUE, 'Sin excepciones.')

    assert 'Pago a 30 dias calendario desde la fecha de emision.' in text
    assert 'la factura pasara a estado vencida' in text
    assert text.endswith('Sin excepciones.')


def test_calculate_due_date_uses_issue_date_and_days():
    assert calculate_due_date('2026-04-10', 15) == '2026-04-25'


def test_resolve_invoice_status_returns_expected_lifecycle_states():
    today = '2026-04-22'

    assert resolve_invoice_status(100, 0, '2026-04-25', today=today) == InvoiceStatus.PENDING
    assert resolve_invoice_status(100, 40, '2026-04-25', today=today) == InvoiceStatus.PARTIAL
    assert resolve_invoice_status(100, 100, '2026-04-25', today=today) == InvoiceStatus.PAID
    assert resolve_invoice_status(100, 0, '2026-04-20', today=today) == InvoiceStatus.OVERDUE
    assert (
        resolve_invoice_status(
            100,
            0,
            '2026-04-20',
            overdue_policy=InvoiceOverduePolicies.AUTO_CANCEL,
            today=today,
        )
        == InvoiceStatus.VOIDED
    )


def test_resolve_invoice_status_preserves_existing_voided_state():
    assert resolve_invoice_status(100, 100, '2026-04-25', current_status='voided', today='2026-04-22') == InvoiceStatus.VOIDED
    assert AUTO_CANCEL_REASON == 'Factura anulada automaticamente por vencimiento'
