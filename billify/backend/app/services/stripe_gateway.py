"""
Cliente ligero para Stripe Checkout usando requests.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import time
from typing import Any

import requests


class StripeGatewayError(RuntimeError):
    """Error funcional devuelto por Stripe."""


class StripeConfigurationError(RuntimeError):
    """Stripe no esta configurado en el entorno."""


class StripeSignatureError(RuntimeError):
    """La firma del webhook no es valida."""


class StripeGateway:
    API_BASE_URL = 'https://api.stripe.com/v1'
    WEBHOOK_TOLERANCE_SECONDS = 300

    def __init__(self) -> None:
        self.secret_key = (os.getenv('STRIPE_SECRET_KEY') or '').strip()
        self.webhook_secret = (os.getenv('STRIPE_WEBHOOK_SECRET') or '').strip()

    def is_configured(self) -> bool:
        return bool(self.secret_key)

    def is_webhook_configured(self) -> bool:
        return bool(self.webhook_secret)

    def _require_secret_key(self) -> None:
        if not self.secret_key:
            raise StripeConfigurationError('STRIPE_SECRET_KEY is not configured')

    def _request(self, method: str, path: str, *, data: dict[str, Any] | None = None) -> dict[str, Any]:
        self._require_secret_key()
        response = requests.request(
            method=method,
            url=f'{self.API_BASE_URL}{path}',
            auth=(self.secret_key, ''),
            data=data or {},
            timeout=20,
        )

        try:
            payload = response.json()
        except ValueError as error:
            raise StripeGatewayError('Stripe returned an invalid response') from error

        if not response.ok:
            message = ((payload.get('error') or {}).get('message')) or 'Stripe request failed'
            raise StripeGatewayError(message)

        return payload

    def create_checkout_session(self, data: dict[str, Any]) -> dict[str, Any]:
        return self._request('POST', '/checkout/sessions', data=data)

    def retrieve_checkout_session(self, session_id: str) -> dict[str, Any]:
        return self._request('GET', f'/checkout/sessions/{session_id}')

    def construct_event(self, payload: str, signature_header: str | None) -> dict[str, Any]:
        if not self.webhook_secret:
            raise StripeConfigurationError('STRIPE_WEBHOOK_SECRET is not configured')
        if not signature_header:
            raise StripeSignatureError('Missing Stripe-Signature header')

        fragments: dict[str, list[str]] = {}
        for chunk in signature_header.split(','):
            if '=' not in chunk:
                continue
            key, value = chunk.split('=', 1)
            fragments.setdefault(key.strip(), []).append(value.strip())

        timestamp = int((fragments.get('t') or ['0'])[0])
        signatures = fragments.get('v1') or []
        signed_payload = f'{timestamp}.{payload}'.encode('utf-8')
        expected_signature = hmac.new(
            self.webhook_secret.encode('utf-8'),
            signed_payload,
            hashlib.sha256,
        ).hexdigest()

        if not any(hmac.compare_digest(expected_signature, candidate) for candidate in signatures):
            raise StripeSignatureError('Webhook signature verification failed')

        if abs(int(time.time()) - timestamp) > self.WEBHOOK_TOLERANCE_SECONDS:
            raise StripeSignatureError('Stripe webhook timestamp is outside the tolerance window')

        return json.loads(payload)
