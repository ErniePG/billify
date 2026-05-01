from __future__ import annotations

from unicodedata import normalize


MAX_ADJUSTMENT_REASON_LENGTH = 20

ADJUSTMENT_REASON_OPTIONS = {
    'credito': (
        'Devolución parcial',
        'Descuento aplicado',
        'Corrección de facturación',
        'Bonificación comercial',
    ),
    'debito': (
        'Cargo extra',
        'Interés por mora',
        'Corrección de facturación',
        'Diferencia de precio',
    ),
}

ADJUSTMENT_REASON_ALIASES = {
    'correccion de facturacion': ('Corrección de facturación', 'Ajuste de factura'),
    'bonificacion comercial': ('Bonificación comercial', 'Bono comercial'),
    'interes por mora': ('Interés por mora',),
    'devolucion parcial': ('Devolución parcial',),
}


def _normalize_text(value: str | None) -> str:
    ascii_text = normalize('NFKD', str(value or '')).encode('ascii', 'ignore').decode('ascii')
    return ' '.join(ascii_text.strip().lower().split())


def _ascii_reason_variants(reason: str) -> tuple[str, ...]:
    ascii_reason = normalize('NFKD', reason).encode('ascii', 'ignore').decode('ascii')
    if ascii_reason == reason:
        return ()
    return (ascii_reason,)


def _truncate_reason(reason: str | None) -> str:
    value = str(reason or '').strip()
    if len(value) <= MAX_ADJUSTMENT_REASON_LENGTH:
        return value
    return value[:MAX_ADJUSTMENT_REASON_LENGTH].strip()


def _append_reason_variant(values: list[str], seen: set[str], candidate: str | None) -> None:
    value = str(candidate or '').strip()
    if not value or value in seen:
        return
    seen.add(value)
    values.append(value)


def build_adjustment_reason_candidates(note_type: str, reason: str | None) -> tuple[str, ...]:
    normalized_type = 'debito' if str(note_type or '').strip().lower() == 'debito' else 'credito'
    cleaned_reason = str(reason or '').strip()
    normalized_reason = _normalize_text(cleaned_reason)
    candidates: list[str] = []
    seen: set[str] = set()

    _append_reason_variant(candidates, seen, cleaned_reason)
    _append_reason_variant(candidates, seen, _truncate_reason(cleaned_reason))

    for alias in ADJUSTMENT_REASON_ALIASES.get(normalized_reason, ()):
        _append_reason_variant(candidates, seen, alias)
        _append_reason_variant(candidates, seen, _truncate_reason(alias))
        for variant in _ascii_reason_variants(alias):
            _append_reason_variant(candidates, seen, variant)
            _append_reason_variant(candidates, seen, _truncate_reason(variant))

    for option in ADJUSTMENT_REASON_OPTIONS[normalized_type]:
        _append_reason_variant(candidates, seen, option)
        _append_reason_variant(candidates, seen, _truncate_reason(option))
        for variant in _ascii_reason_variants(option):
            _append_reason_variant(candidates, seen, variant)
            _append_reason_variant(candidates, seen, _truncate_reason(variant))

    return tuple(candidates)


def normalize_adjustment_reason(note_type: str, reason: str | None, description: str | None = '') -> tuple[str, str]:
    normalized_type = 'debito' if str(note_type or '').strip().lower() == 'debito' else 'credito'
    options = ADJUSTMENT_REASON_OPTIONS[normalized_type]
    cleaned_reason = str(reason or '').strip()
    cleaned_description = str(description or '').strip()
    normalized_reason = _normalize_text(cleaned_reason)

    for option in options:
        if _normalize_text(option) == normalized_reason:
            return option, cleaned_description

    aliased_reasons = ADJUSTMENT_REASON_ALIASES.get(normalized_reason, ())
    for aliased_reason in aliased_reasons:
        if aliased_reason in options:
            return aliased_reason, cleaned_description

    fallback_reason = options[0]
    if cleaned_reason:
        extra_context = f'Motivo original: {cleaned_reason}.'
        if cleaned_description:
            if _normalize_text(cleaned_reason) not in _normalize_text(cleaned_description):
                cleaned_description = f'{cleaned_description} {extra_context}'.strip()
        else:
            cleaned_description = extra_context

    return fallback_reason, cleaned_description
