"""
Helpers compartidos para verificacion publica de facturas.
"""

from __future__ import annotations

import os
import uuid
from typing import Any

from flask import current_app, has_app_context

from app.core.config import config as env_config

DEFAULT_FRONTEND_URL = 'http://localhost:3000'


def _stringify(value: Any) -> str:
    return str(value or '').strip()


def build_invoice_verification_code(invoice: dict[str, Any]) -> str:
    """
    Genera un codigo corto, estable y reproducible para una factura.
    """

    seed = '|'.join([
        _stringify(invoice.get('id')),
        _stringify(invoice.get('company_id')),
        _stringify(invoice.get('invoice_number')),
        _stringify(invoice.get('issue_date')),
        _stringify(invoice.get('total')),
    ])
    return str(uuid.uuid5(uuid.NAMESPACE_URL, seed)).split('-')[0].upper()


def get_frontend_app_url() -> str:
    """
    Resuelve la URL base del frontend con fallback seguro para desarrollo.
    """

    configured = ''

    if has_app_context():
        configured = _stringify(current_app.config.get('FRONTEND_APP_URL'))
        if not configured:
            origins = current_app.config.get('CORS_ORIGINS') or []
            if isinstance(origins, str):
                origins = origins.split(',')
            configured = _stringify(origins[0] if origins else '')

    if not configured:
        configured = _stringify(env_config('FRONTEND_APP_URL', default=''))
    if not configured:
        configured = _stringify(os.getenv('FRONTEND_APP_URL', ''))
    if not configured:
        configured = _stringify(env_config('CORS_ORIGINS', default=DEFAULT_FRONTEND_URL).split(',')[0])

    return configured.rstrip('/') or DEFAULT_FRONTEND_URL


def build_invoice_verification_path(invoice: dict[str, Any]) -> str:
    invoice_id = int(invoice.get('id') or 0)
    verification_code = build_invoice_verification_code(invoice)
    return f'/verificar/factura/{invoice_id}/{verification_code}'


def build_invoice_verification_url(invoice: dict[str, Any]) -> str:
    return f'{get_frontend_app_url()}{build_invoice_verification_path(invoice)}'
