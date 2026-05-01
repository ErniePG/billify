from app.utils.adjustment_reason_options import (
    MAX_ADJUSTMENT_REASON_LENGTH,
    build_adjustment_reason_candidates,
    normalize_adjustment_reason,
)


def test_normalize_adjustment_reason_keeps_allowed_reason():
    reason, description = normalize_adjustment_reason('debito', 'Interes por mora', 'Recargo operativo')
    assert reason == 'Interés por mora'
    assert description == 'Recargo operativo'


def test_normalize_adjustment_reason_keeps_legacy_credit_reason():
    reason, description = normalize_adjustment_reason('credito', 'Bonificacion comercial', '')
    assert reason == 'Bonificación comercial'
    assert description == ''


def test_normalize_adjustment_reason_falls_back_and_preserves_original_reason():
    reason, description = normalize_adjustment_reason('debito', 'Ajuste tecnico', 'Ajuste estrategico')
    assert reason == 'Cargo extra'
    assert 'Motivo original: Ajuste tecnico.' in description
    assert 'Ajuste estrategico' in description


def test_build_adjustment_reason_candidates_include_canonical_ascii_and_short_variants():
    candidates = build_adjustment_reason_candidates('credito', 'Bonificacion comercial')

    assert candidates[0] == 'Bonificacion comercial'
    assert 'Bonificación comercial' in candidates
    assert 'Bono comercial' in candidates


def test_build_adjustment_reason_candidates_include_short_safe_variant_for_long_reasons():
    candidates = build_adjustment_reason_candidates('debito', 'Corrección de facturación')

    assert 'Corrección de facturación' in candidates
    assert 'Ajuste de factura' in candidates
    assert any(len(candidate) <= MAX_ADJUSTMENT_REASON_LENGTH for candidate in candidates)
