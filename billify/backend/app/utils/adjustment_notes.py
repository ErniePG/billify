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
        summary['signed_total'] += amount

        if amount >= 0:
            summary['credit_total'] += amount
        else:
            summary['debit_total'] += abs(amount)

    return summaries


def infer_adjustment_note_type(note: dict[str, Any] | None) -> str:
    if not note:
        return 'credito'

    amount = Decimal(str(note.get('amount') or 0))
    note_number = str(note.get('note_number') or '').upper()
    if amount < 0 or note_number.startswith('ND-'):
        return 'debito'
    return 'credito'
