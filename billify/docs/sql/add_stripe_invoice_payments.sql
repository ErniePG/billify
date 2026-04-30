BEGIN;

ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS stripe_enabled BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS stripe_collect_invoice_payments BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.company_settings
ADD COLUMN IF NOT EXISTS stripe_statement_descriptor VARCHAR(22);

ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS payment_source VARCHAR(20);

UPDATE public.payments
SET payment_source = 'manual'
WHERE payment_source IS NULL;

ALTER TABLE public.payments
ALTER COLUMN payment_source SET DEFAULT 'manual';

ALTER TABLE public.payments
ALTER COLUMN payment_source SET NOT NULL;

ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS external_reference VARCHAR(255);

ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS external_session_id VARCHAR(255);

ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS provider_payload JSONB NOT NULL DEFAULT '{}'::JSONB;

UPDATE public.payments
SET provider_payload = '{}'::JSONB
WHERE provider_payload IS NULL;

ALTER TABLE public.payments
DROP CONSTRAINT IF EXISTS payments_payment_method_check;

ALTER TABLE public.payments
DROP CONSTRAINT IF EXISTS payments_payment_source_check;

ALTER TABLE public.payments
ADD CONSTRAINT payments_payment_method_check
CHECK (payment_method IN ('efectivo', 'tarjeta', 'transferencia', 'cheque', 'stripe'));

ALTER TABLE public.payments
ADD CONSTRAINT payments_payment_source_check
CHECK (payment_source IN ('manual', 'stripe'));

CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_external_reference
ON public.payments(external_reference)
WHERE external_reference IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_external_session_id
ON public.payments(external_session_id)
WHERE external_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_payment_source
ON public.payments(payment_source);

COMMIT;
