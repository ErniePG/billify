from __future__ import annotations

from decimal import Decimal
from typing import Any, Callable


AdjustmentSummary = dict[str, Decimal]


def empty_adjustment_summary() -> AdjustmentSummary:
    return {
        'signed_total': Decimal('0.00'),
        'credit_total': Decimal('0.00'),
        'debit_total': Decimal('0.00'),
    }


def summarize_adjustment_notes(
    rows: list[dict[str, Any]] | None,
    to_decimal: Callable[[Any], Decimal],
) -> dict[int, AdjustmentSummary]:
    summaries: dict[int, AdjustmentSummary] = {}

    for row in rows or []:
        invoice_id = int(row['invoice_id'])
        amount = to_decimal(row.get('amount'))
        summary = summaries.setdefault(invoice_id, empty_adjustment_summary())
        note_type = infer_adjustment_note_type(row)
        signed_amount = amount if note_type == 'credito' else amount * Decimal('-1')
        summary['signed_total'] += signed_amount

        if note_type == 'credito':
            summary['credit_total'] += amount
        else:
            summary['debit_total'] += amount

    return summaries


def infer_adjustment_note_type(note: dict[str, Any] | None) -> str:
    if not note:
        return 'credito'

    note_number = str(note.get('note_number') or '').upper()
    if note_number.startswith('ND-'):
        return 'debito'
    amount = Decimal(str(note.get('amount') or 0))
    if amount < 0:
        return 'debito'
    return 'credito'
