import pytest

from app.services.stripe_payment_service import STRIPE_CHECKOUT_SESSION_PLACEHOLDER, StripePaymentService


SAMPLE_INVOICE = {
    'id': 18,
    'company_id': 11,
    'invoice_number': 'B01-00000018',
    'issue_date': '2026-04-22',
    'total': 1250.0,
}


def test_build_return_url_preserves_checkout_session_placeholder():
    service = StripePaymentService.__new__(StripePaymentService)

    url = service._build_return_url(SAMPLE_INVOICE, payment_state='success', include_session_id=True)

    assert f'session_id={STRIPE_CHECKOUT_SESSION_PLACEHOLDER}' in url
    assert '%7BCHECKOUT_SESSION_ID%7D' not in url


def test_get_public_checkout_status_rejects_invalid_session_id():
    service = StripePaymentService.__new__(StripePaymentService)

    with pytest.raises(ValueError, match='Stripe session is invalid'):
        service.get_public_checkout_status(18, 'ABC12345', STRIPE_CHECKOUT_SESSION_PLACEHOLDER)