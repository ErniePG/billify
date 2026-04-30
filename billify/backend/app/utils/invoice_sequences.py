from __future__ import annotations

from datetime import date
from typing import Any

SEQUENCE_WARNING_THRESHOLD = 50
SEQUENCE_CRITICAL_THRESHOLD = 10


def build_branch_sequence_prefix(branch: dict[str, Any] | None, branch_id: int | None = None) -> str:
    branch = branch or {}
    explicit_prefix = str(branch.get('ncf_series') or '').strip()
    if explicit_prefix:
        return explicit_prefix.upper()

    branch_code = str(branch.get('code') or '').strip()
    if branch_code:
        return branch_code.upper()

    if branch_id:
        return f'B{int(branch_id):02d}'

    return 'B01'


def _to_int(value: Any, fallback: int) -> int:
    try:
        return int(value)
    except (TypeError, ValueError):
        return fallback


def format_sequence_number(prefix: str, number: int) -> str:
    clean_prefix = str(prefix or 'B01').strip().upper()
    return f'{clean_prefix}-{int(number):08d}'


def normalize_sequence_config(sequence_config: dict[str, Any] | None) -> dict[str, Any]:
    if not sequence_config:
        return {}

    normalized: dict[str, Any] = {}

    for key in ('start_number', 'end_number', 'current_number'):
        value = sequence_config.get(key)
        if value in (None, ''):
            continue
        normalized[key] = int(value)

    if 'expiry_date' in sequence_config:
        raw_expiry = str(sequence_config.get('expiry_date') or '').strip()
        if raw_expiry:
            date.fromisoformat(raw_expiry)
            normalized['expiry_date'] = raw_expiry
        else:
            normalized['expiry_date'] = None

    start_number = normalized.get('start_number')
    end_number = normalized.get('end_number')
    current_number = normalized.get('current_number')

    effective_start = start_number if start_number is not None else 1
    effective_end = end_number if end_number is not None else 999999

    if effective_start < 1:
        raise ValueError('Sequence start number must be greater than zero')
    if effective_end < effective_start:
        raise ValueError('Sequence end number must be greater than or equal to start number')
    if current_number is not None and current_number < effective_start - 1:
        raise ValueError('Current sequence number cannot be lower than start number minus one')
    if current_number is not None and current_number > effective_end:
        raise ValueError('Current sequence number cannot exceed the sequence limit')

    return normalized


def build_invoice_sequence_snapshot(sequence: dict[str, Any] | None) -> dict[str, Any] | None:
    if not sequence:
        return None

    prefix = str(sequence.get('prefix') or 'B01').strip().upper()
    start_number = max(_to_int(sequence.get('start_number'), 1), 1)
    end_number = max(_to_int(sequence.get('end_number'), 999999), start_number)
    current_number = max(_to_int(sequence.get('current_number'), 0), start_number - 1)
    next_number = current_number + 1
    remaining_numbers = max(end_number - current_number, 0)
    expiry_date = str(sequence.get('expiry_date') or '').strip() or None
    is_expired = False

    if expiry_date:
        try:
            is_expired = date.fromisoformat(expiry_date) < date.today()
        except ValueError:
            expiry_date = None

    alert_level = 'ok'
    if remaining_numbers <= 0:
        alert_level = 'exhausted'
    elif remaining_numbers <= SEQUENCE_CRITICAL_THRESHOLD:
        alert_level = 'critical'
    elif remaining_numbers <= SEQUENCE_WARNING_THRESHOLD:
        alert_level = 'warning'

    if is_expired and alert_level == 'ok':
        alert_level = 'expired'

    return {
        **sequence,
        'prefix': prefix,
        'start_number': start_number,
        'end_number': end_number,
        'current_number': current_number,
        'next_number': next_number,
        'remaining_numbers': remaining_numbers,
        'is_expired': is_expired,
        'alert_level': alert_level,
        'next_invoice_number': format_sequence_number(prefix, next_number),
    }


def ensure_branch_invoice_sequence(
    supabase: Any,
    branch_id: int,
    branch: dict[str, Any] | None = None,
) -> dict[str, Any]:
    existing = (
        supabase.table('invoice_sequences')
        .select('*')
        .eq('branch_id', branch_id)
        .eq('is_active', True)
        .order('created_at', desc=True)
        .limit(1)
        .execute()
    )

    if existing.data:
        return existing.data[0]

    branch_data = branch
    if branch_data is None:
        branch_result = (
            supabase.table('branches')
            .select('id, code, ncf_series')
            .eq('id', branch_id)
            .single()
            .execute()
        )
        branch_data = branch_result.data

    if not branch_data:
        raise ValueError('Branch not found while ensuring invoice sequence')

    payload = {
        'branch_id': branch_id,
        'prefix': build_branch_sequence_prefix(branch_data, branch_id),
        'current_number': 0,
        'start_number': 1,
        'end_number': 999999,
        'start_date': date.today().isoformat(),
        'is_active': True,
    }

    result = supabase.table('invoice_sequences').insert(payload).execute()
    if not result.data:
        raise RuntimeError('Error creating invoice sequence for branch')

    return result.data[0]


def sync_branch_invoice_sequence_prefix(
    supabase: Any,
    branch_id: int,
    branch: dict[str, Any] | None = None,
) -> dict[str, Any]:
    branch_data = branch
    if branch_data is None:
        branch_result = (
            supabase.table('branches')
            .select('id, code, ncf_series')
            .eq('id', branch_id)
            .single()
            .execute()
        )
        branch_data = branch_result.data

    active_sequence = ensure_branch_invoice_sequence(supabase, branch_id, branch_data)
    next_prefix = build_branch_sequence_prefix(branch_data, branch_id)

    if str(active_sequence.get('prefix') or '').strip().upper() == next_prefix:
        return active_sequence

    result = (
        supabase.table('invoice_sequences')
        .update({'prefix': next_prefix})
        .eq('id', active_sequence['id'])
        .execute()
    )

    return result.data[0] if result.data else {**active_sequence, 'prefix': next_prefix}


def update_branch_invoice_sequence(
    supabase: Any,
    branch_id: int,
    branch: dict[str, Any] | None = None,
    sequence_config: dict[str, Any] | None = None,
) -> dict[str, Any]:
    active_sequence = sync_branch_invoice_sequence_prefix(supabase, branch_id, branch)
    normalized = normalize_sequence_config(sequence_config)
    if not normalized:
        return active_sequence

    result = (
        supabase.table('invoice_sequences')
        .update(normalized)
        .eq('id', active_sequence['id'])
        .execute()
    )

    return result.data[0] if result.data else {**active_sequence, **normalized}
