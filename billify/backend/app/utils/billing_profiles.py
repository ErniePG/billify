"""
Billing helpers for currency, exchange rates, and monetary rounding.
"""

from __future__ import annotations

import json
from decimal import Decimal, ROUND_HALF_UP
from typing import Any

TWO_DECIMALS = Decimal('0.01')
SIX_DECIMALS = Decimal('0.000001')

ALLOWED_CURRENCIES = ('RD$', 'US$', '\u20ac')
CURRENCY_ALIASES = {
    'RD$': 'RD$',
    'DOP': 'RD$',
    'US$': 'US$',
    'USD': 'US$',
    '$ USD': 'US$',
    '\u20ac': '\u20ac',
    'EUR': '\u20ac',
}


def _parse_json_if_needed(value: Any) -> Any:
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return None
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return value
    return value


def to_decimal(value: Any) -> Decimal:
    return Decimal(str(value or 0))


def quantize_money(value: Any) -> Decimal:
    return to_decimal(value).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)


def quantize_rate(value: Any) -> Decimal:
    return to_decimal(value).quantize(SIX_DECIMALS, rounding=ROUND_HALF_UP)


def normalize_currency(value: Any, default: str = 'RD$') -> str:
    candidate = str(value or '').strip()
    normalized = CURRENCY_ALIASES.get(candidate, candidate)
    if normalized not in ALLOWED_CURRENCIES:
        return default
    return normalized


def normalize_supported_currencies(value: Any, base_currency: str = 'RD$') -> list[str]:
    base = normalize_currency(base_currency, 'RD$')
    parsed = _parse_json_if_needed(value)

    if isinstance(parsed, (list, tuple, set)):
        items = parsed
    elif parsed in (None, ''):
        items = [base]
    else:
        items = [parsed]

    ordered: list[str] = []
    for item in items:
        normalized = normalize_currency(item, '')
        if normalized and normalized not in ordered:
            ordered.append(normalized)

    if base not in ordered:
        ordered.insert(0, base)

    return ordered


def normalize_exchange_rates(
    value: Any,
    base_currency: str = 'RD$',
    supported_currencies: list[str] | None = None,
) -> dict[str, float]:
    base = normalize_currency(base_currency, 'RD$')
    currencies = normalize_supported_currencies(supported_currencies or [base], base)
    parsed = _parse_json_if_needed(value)
    raw_rates = parsed if isinstance(parsed, dict) else {}

    normalized: dict[str, float] = {}
    for currency in currencies:
        if currency == base:
            continue

        raw_value = raw_rates.get(currency)
        if raw_value in (None, ''):
            continue

        rate = quantize_rate(raw_value)
        if rate <= 0:
            continue

        normalized[currency] = float(rate)

    return normalized


def get_exchange_rate(
    currency: Any,
    base_currency: Any,
    exchange_rates: Any,
) -> Decimal:
    base = normalize_currency(base_currency, 'RD$')
    target = normalize_currency(currency, base)

    if target == base:
        return Decimal('1')

    normalized_rates = normalize_exchange_rates(exchange_rates, base, [base, target])
    rate = normalized_rates.get(target)
    if rate is None:
        raise ValueError(f'Exchange rate for {target} is required')

    return quantize_rate(rate)


def convert_from_base(
    amount: Any,
    target_currency: Any,
    base_currency: Any,
    exchange_rates: Any,
) -> Decimal:
    base = normalize_currency(base_currency, 'RD$')
    target = normalize_currency(target_currency, base)
    amount_decimal = quantize_money(amount)

    if target == base:
        return amount_decimal

    rate = get_exchange_rate(target, base, exchange_rates)
    return (amount_decimal / rate).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)


def convert_to_base(
    amount: Any,
    source_currency: Any,
    base_currency: Any,
    exchange_rates: Any,
) -> Decimal:
    base = normalize_currency(base_currency, 'RD$')
    source = normalize_currency(source_currency, base)
    amount_decimal = quantize_money(amount)

    if source == base:
        return amount_decimal

    rate = get_exchange_rate(source, base, exchange_rates)
    return (amount_decimal * rate).quantize(TWO_DECIMALS, rounding=ROUND_HALF_UP)
