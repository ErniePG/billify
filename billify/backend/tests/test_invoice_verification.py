from app.utils.invoice_verification import (
    build_invoice_verification_code,
    build_invoice_verification_path,
    build_invoice_verification_url,
)


SAMPLE_INVOICE = {
    'id': 18,
    'company_id': 11,
    'invoice_number': 'B01-00000018',
    'issue_date': '2026-04-22',
    'total': 1250.0,
}


def test_build_invoice_verification_code_is_stable():
    assert build_invoice_verification_code(SAMPLE_INVOICE) == build_invoice_verification_code(SAMPLE_INVOICE)
    assert len(build_invoice_verification_code(SAMPLE_INVOICE)) == 8


def test_build_invoice_verification_path_contains_invoice_id_and_code():
    code = build_invoice_verification_code(SAMPLE_INVOICE)

    assert build_invoice_verification_path(SAMPLE_INVOICE) == f'/verificar/factura/18/{code}'


def test_build_invoice_verification_url_uses_default_frontend_url():
    url = build_invoice_verification_url(SAMPLE_INVOICE)

    assert url.startswith('http://localhost:3000/verificar/factura/18/')
