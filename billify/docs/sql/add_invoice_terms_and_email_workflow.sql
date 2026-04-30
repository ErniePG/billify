-- ============================================================
-- BILLIFY: PAYMENT TERMS + OVERDUE POLICY
-- Fecha: 2026-04-14
-- Ejecutar despues de bd.sql y create_reports_and_settings_tables.sql
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- company_settings: politica por defecto al vencerse una factura
-- ------------------------------------------------------------
ALTER TABLE company_settings
    ADD COLUMN IF NOT EXISTS default_overdue_policy VARCHAR(30) NOT NULL DEFAULT 'mark_overdue';

ALTER TABLE company_settings
    DROP CONSTRAINT IF EXISTS company_settings_default_overdue_policy_check;

ALTER TABLE company_settings
    ADD CONSTRAINT company_settings_default_overdue_policy_check
    CHECK (default_overdue_policy IN ('mark_overdue', 'auto_cancel'));

UPDATE company_settings
SET default_overdue_policy = 'mark_overdue'
WHERE default_overdue_policy IS NULL
   OR default_overdue_policy NOT IN ('mark_overdue', 'auto_cancel');

-- ------------------------------------------------------------
-- invoices: terminos estructurados por factura
-- ------------------------------------------------------------
ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS payment_terms_days INTEGER NOT NULL DEFAULT 30;

ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS overdue_policy VARCHAR(30) NOT NULL DEFAULT 'mark_overdue';

ALTER TABLE invoices
    DROP CONSTRAINT IF EXISTS invoices_payment_terms_days_check;

ALTER TABLE invoices
    ADD CONSTRAINT invoices_payment_terms_days_check
    CHECK (payment_terms_days >= 0 AND payment_terms_days <= 365);

ALTER TABLE invoices
    DROP CONSTRAINT IF EXISTS invoices_overdue_policy_check;

ALTER TABLE invoices
    ADD CONSTRAINT invoices_overdue_policy_check
    CHECK (overdue_policy IN ('mark_overdue', 'auto_cancel'));

UPDATE invoices
SET payment_terms_days = CASE
    WHEN issue_date IS NOT NULL AND due_date IS NOT NULL THEN GREATEST(0, due_date - issue_date)
    ELSE payment_terms_days
END;

UPDATE invoices
SET overdue_policy = 'mark_overdue'
WHERE overdue_policy IS NULL
   OR overdue_policy NOT IN ('mark_overdue', 'auto_cancel');

COMMIT;
