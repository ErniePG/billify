-- Ajusta la columna reason y el constraint de credit_notes
-- para soportar notas de credito y debito con motivos legacy y nuevos.

ALTER TABLE credit_notes
    ALTER COLUMN reason TYPE TEXT;

ALTER TABLE credit_notes
    DROP CONSTRAINT IF EXISTS check_motivo_valido;

ALTER TABLE credit_notes
    ADD CONSTRAINT check_motivo_valido
    CHECK (
        reason IN (
            'Devolución parcial',
            'Devolucion parcial',
            'Descuento aplicado',
            'Corrección de facturación',
            'Correccion de facturacion',
            'Bonificación comercial',
            'Bonificacion comercial',
            'Cargo extra',
            'Interés por mora',
            'Interes por mora',
            'Diferencia de precio',
            'Ajuste de factura',
            'Bono comercial'
        )
    );
