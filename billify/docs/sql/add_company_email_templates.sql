-- ------------------------------------------------------------
-- Editable email templates per company
-- Paste this into Supabase to persist the new settings fields.
-- ------------------------------------------------------------

ALTER TABLE public.company_settings
    ADD COLUMN IF NOT EXISTS invoice_email_subject_template TEXT,
    ADD COLUMN IF NOT EXISTS invoice_email_message_template TEXT,
    ADD COLUMN IF NOT EXISTS payment_receipt_subject_template TEXT,
    ADD COLUMN IF NOT EXISTS payment_receipt_message_template TEXT;

ALTER TABLE public.company_settings
    ALTER COLUMN invoice_email_subject_template SET DEFAULT 'Factura {{invoice_number}} - {{company_name}}',
    ALTER COLUMN invoice_email_message_template SET DEFAULT 'Hola {{customer_name}},

Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} por un total de {{total}}.

Fecha de vencimiento: {{due_date}}.

Gracias por tu confianza.',
    ALTER COLUMN payment_receipt_subject_template SET DEFAULT 'Recibo de pago - Factura {{invoice_number}}',
    ALTER COLUMN payment_receipt_message_template SET DEFAULT 'Hola {{customer_name}},

Confirmamos un pago de {{amount_paid}} aplicado a la factura {{invoice_number}} de {{company_name}}.

Balance pendiente: {{pending_balance}}.

Gracias por tu pago.';

UPDATE public.company_settings
SET
    invoice_email_subject_template = COALESCE(NULLIF(invoice_email_subject_template, ''), 'Factura {{invoice_number}} - {{company_name}}'),
    invoice_email_message_template = COALESCE(NULLIF(invoice_email_message_template, ''), 'Hola {{customer_name}},

Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} por un total de {{total}}.

Fecha de vencimiento: {{due_date}}.

Gracias por tu confianza.'),
    payment_receipt_subject_template = COALESCE(NULLIF(payment_receipt_subject_template, ''), 'Recibo de pago - Factura {{invoice_number}}'),
    payment_receipt_message_template = COALESCE(NULLIF(payment_receipt_message_template, ''), 'Hola {{customer_name}},

Confirmamos un pago de {{amount_paid}} aplicado a la factura {{invoice_number}} de {{company_name}}.

Balance pendiente: {{pending_balance}}.

Gracias por tu pago.');