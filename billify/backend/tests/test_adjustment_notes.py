from decimal import Decimal

from app.utils.adjustment_notes import infer_adjustment_note_type, summarize_adjustment_notes


def test_infer_adjustment_note_type_prefers_note_number_prefix():
    assert infer_adjustment_note_type({'note_number': 'ND-00000001', 'amount': 50}) == 'debito'
    assert infer_adjustment_note_type({'note_number': 'NC-00000001', 'amount': 50}) == 'credito'


def test_summarize_adjustment_notes_treats_debit_notes_as_positive_storage_but_negative_effect():
    rows = [
        {'invoice_id': 17, 'note_number': 'NC-00000001', 'amount': 100},
        {'invoice_id': 17, 'note_number': 'ND-00000001', 'amount': 50},
    ]

    summaries = summarize_adjustment_notes(rows, lambda value: Decimal(str(value or 0)))

    assert summaries[17]['credit_total'] == Decimal('100')
    assert summaries[17]['debit_total'] == Decimal('50')
    assert summaries[17]['signed_total'] == Decimal('50')
