-- ============================================================
-- BILLIFY
-- SCRIPT CONSOLIDADO DE BASE DE DATOS PARA ENTREGABLE
-- Fecha de consolidacion: 2026-05-01
--
-- Incluye:
-- - tablas base del sistema
-- - indices
-- - RPC / funciones SQL
-- - triggers
-- - buckets de storage usados por la app
-- - preparacion de Realtime
--
-- Nota:
-- - Las Edge Functions de Supabase NO estan implementadas en este repositorio.
-- - El flujo publico de Stripe se resuelve desde el backend Flask por webhook.
-- ============================================================

BEGIN;

-- ============================================================
-- 0. EXTENSIONES
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================
-- 1. SEGURIDAD / USUARIOS / ROLES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.roles (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
    id BIGSERIAL PRIMARY KEY,
    module VARCHAR(50) NOT NULL,
    action VARCHAR(50) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT permissions_unique_module_action UNIQUE (module, action)
);

CREATE TABLE IF NOT EXISTS public.users (
    id UUID PRIMARY KEY,
    email VARCHAR(120) UNIQUE NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    avatar_url VARCHAR(500),
    rol_id BIGINT REFERENCES public.roles(id) ON DELETE SET NULL,
    company_id BIGINT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
    id BIGSERIAL PRIMARY KEY,
    role_id BIGINT NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id BIGINT NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT role_permissions_unique UNIQUE (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
    user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
    theme VARCHAR(20) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'system')),
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
    language VARCHAR(20) NOT NULL DEFAULT 'es-DO',
    date_format VARCHAR(20) NOT NULL DEFAULT 'dd/mm/yyyy'
        CHECK (date_format IN ('dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd')),
    sidebar_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
    reduce_motion BOOLEAN NOT NULL DEFAULT FALSE,
    show_dashboard_totals BOOLEAN NOT NULL DEFAULT TRUE,
    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    invoice_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    payment_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    report_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    marketing_notifications BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. EMPRESAS / MEMBRESIAS / CONFIGURACION
-- ============================================================

CREATE TABLE IF NOT EXISTS public.companies (
    id BIGSERIAL PRIMARY KEY,
    rnc VARCHAR(11) NOT NULL UNIQUE,
    legal_name VARCHAR(255) NOT NULL,
    trade_name VARCHAR(255),
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(120),
    tax_regime VARCHAR(50),
    logo_url VARCHAR(500),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.users
    DROP CONSTRAINT IF EXISTS users_company_id_fkey;

ALTER TABLE public.users
    ADD CONSTRAINT users_company_id_fkey
    FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.company_users (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    company_role VARCHAR(20) NOT NULL DEFAULT 'empleado'
        CHECK (company_role IN ('owner', 'admin', 'contador', 'cajero', 'vendedor', 'empleado')),
    is_owner BOOLEAN NOT NULL DEFAULT FALSE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT company_users_unique UNIQUE (company_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.company_settings (
    company_id BIGINT PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE,
    currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 18.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    default_retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00
        CHECK (default_retention_rate >= 0 AND default_retention_rate <= 100),
    allow_tax_exempt_customers BOOLEAN NOT NULL DEFAULT TRUE,
    supported_currencies JSONB NOT NULL DEFAULT '["RD$"]'::JSONB,
    exchange_rates JSONB NOT NULL DEFAULT '{}'::JSONB,
    permission_overrides JSONB NOT NULL DEFAULT '{}'::JSONB,
    payment_terms_days INTEGER NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0 AND payment_terms_days <= 365),
    default_overdue_policy VARCHAR(30) NOT NULL DEFAULT 'mark_overdue'
        CHECK (default_overdue_policy IN ('mark_overdue', 'auto_cancel')),
    default_invoice_notes TEXT,
    invoice_footer TEXT,
    email_reply_to VARCHAR(120),
    email_cc VARCHAR(120),
    email_signature TEXT,
    auto_send_invoice BOOLEAN NOT NULL DEFAULT FALSE,
    attach_pdf_to_email BOOLEAN NOT NULL DEFAULT TRUE,
    send_payment_receipt BOOLEAN NOT NULL DEFAULT TRUE,
    invoice_email_subject_template TEXT DEFAULT 'Factura {{invoice_number}} - {{company_name}}',
    invoice_email_message_template TEXT DEFAULT 'Hola {{customer_name}},

Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} por un total de {{total}}.

Fecha de vencimiento: {{due_date}}.

Gracias por tu confianza.',
    payment_receipt_subject_template TEXT DEFAULT 'Recibo de pago - Factura {{invoice_number}}',
    payment_receipt_message_template TEXT DEFAULT 'Hola {{customer_name}},

Confirmamos un pago de {{amount_paid}} aplicado a la factura {{invoice_number}} de {{company_name}}.

Balance pendiente: {{pending_balance}}.

Gracias por tu pago.',
    stripe_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    stripe_collect_invoice_payments BOOLEAN NOT NULL DEFAULT FALSE,
    stripe_statement_descriptor VARCHAR(22),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.branches (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    code VARCHAR(20) NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    email VARCHAR(120),
    ncf_series VARCHAR(20),
    warehouse BOOLEAN NOT NULL DEFAULT TRUE,
    is_main BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT branches_unique_code_company UNIQUE (code, company_id),
    CONSTRAINT branches_unique_ncf_company UNIQUE (ncf_series, company_id)
);

-- ============================================================
-- 3. CATALOGO COMERCIAL
-- ============================================================

CREATE TABLE IF NOT EXISTS public.categories (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customers (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    id_type VARCHAR(20) NOT NULL CHECK (id_type IN ('cedula', 'rnc', 'pasaporte', 'otro')),
    id_number VARCHAR(30) NOT NULL,
    customer_type VARCHAR(30) NOT NULL DEFAULT 'persona' CHECK (customer_type IN ('persona', 'empresa')),
    name VARCHAR(200) NOT NULL,
    trade_name VARCHAR(255),
    email VARCHAR(120),
    phone VARCHAR(20),
    celular VARCHAR(20),
    address TEXT,
    city VARCHAR(120),
    province VARCHAR(120),
    zip_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'Republica Dominicana',
    avatar_url VARCHAR(500),
    has_tax BOOLEAN NOT NULL DEFAULT TRUE,
    retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00 CHECK (retention_rate >= 0 AND retention_rate <= 100),
    preferred_currency VARCHAR(10),
    credit_limit DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    credit_days INTEGER NOT NULL DEFAULT 0,
    outstanding_balance DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    notes TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT customers_unique_id_company UNIQUE (id_number, company_id)
);

CREATE TABLE IF NOT EXISTS public.products (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    branch_id BIGINT NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category_id BIGINT REFERENCES public.categories(id) ON DELETE SET NULL,
    type VARCHAR(20) NOT NULL DEFAULT 'producto' CHECK (type IN ('producto', 'servicio')),
    price DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    cost DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    has_tax BOOLEAN NOT NULL DEFAULT TRUE,
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 18.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    unit_of_measure VARCHAR(20) NOT NULL DEFAULT 'unidad',
    stock DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    min_stock DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    track_stock BOOLEAN NOT NULL DEFAULT FALSE,
    image_url VARCHAR(500),
    additional_images JSONB NOT NULL DEFAULT '[]'::JSONB,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT products_unique_code_company_branch UNIQUE (company_id, branch_id, code)
);

-- ============================================================
-- 4. FACTURACION
-- ============================================================

CREATE TABLE IF NOT EXISTS public.invoice_sequences (
    id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
    prefix VARCHAR(20) NOT NULL,
    current_number INTEGER NOT NULL DEFAULT 0,
    start_number INTEGER NOT NULL DEFAULT 1,
    end_number INTEGER NOT NULL DEFAULT 999999,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expiry_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT invoice_sequences_unique_prefix UNIQUE (prefix, branch_id)
);

CREATE TABLE IF NOT EXISTS public.invoices (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    branch_id BIGINT NOT NULL REFERENCES public.branches(id) ON DELETE RESTRICT,
    customer_id BIGINT NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    invoice_number VARCHAR(30) NOT NULL,
    issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE,
    payment_terms_days INTEGER NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0 AND payment_terms_days <= 365),
    overdue_policy VARCHAR(30) NOT NULL DEFAULT 'mark_overdue'
        CHECK (overdue_policy IN ('mark_overdue', 'auto_cancel')),
    currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    base_currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    exchange_rate DECIMAL(18, 6) NOT NULL DEFAULT 1.000000 CHECK (exchange_rate > 0),
    subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    taxable_subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    exempt_subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    discount_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00 CHECK (retention_rate >= 0 AND retention_rate <= 100),
    retention_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    gross_total DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    taxable_subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    exempt_subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    tax_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    retention_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    gross_total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'pendiente'
        CHECK (status IN ('pendiente', 'pagada', 'parcial', 'vencida', 'voided')),
    notes TEXT,
    terms TEXT,
    void_reason TEXT,
    void_date TIMESTAMPTZ,
    voided_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT invoices_unique_number UNIQUE (invoice_number, company_id)
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
    id BIGSERIAL PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    product_id BIGINT REFERENCES public.products(id) ON DELETE RESTRICT,
    product_code VARCHAR(50),
    product_name VARCHAR(255) NOT NULL,
    description TEXT,
    quantity DECIMAL(15, 2) NOT NULL DEFAULT 1.00,
    unit_of_measure VARCHAR(20) NOT NULL DEFAULT 'unidad',
    unit_price DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    gross_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    discount_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    discount_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    has_tax BOOLEAN NOT NULL DEFAULT TRUE,
    is_tax_exempt BOOLEAN NOT NULL DEFAULT FALSE,
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    tax_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    tax_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.credit_notes (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
    invoice_id BIGINT NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
    note_number VARCHAR(30) NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    reason TEXT NOT NULL,
    description TEXT,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT credit_notes_unique_number UNIQUE (note_number, company_id),
    CONSTRAINT check_motivo_valido CHECK (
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
    )
);

CREATE TABLE IF NOT EXISTS public.invoice_audit (
    id BIGSERIAL PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    action VARCHAR(30) NOT NULL CHECK (
        action IN ('create', 'edit', 'void', 'pay', 'credit_note', 'debit_note', 'send_email', 'send_reminder', 'email_failed', 'system_event')
    ),
    description TEXT NOT NULL,
    previous_data JSONB,
    new_data JSONB,
    ip_address VARCHAR(64),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 5. PAGOS / REPORTES
-- ============================================================

CREATE TABLE IF NOT EXISTS public.payments (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    customer_id BIGINT NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    invoice_id BIGINT NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(30) NOT NULL
        CHECK (payment_method IN ('efectivo', 'tarjeta', 'transferencia', 'cheque', 'stripe')),
    payment_source VARCHAR(20) NOT NULL DEFAULT 'manual'
        CHECK (payment_source IN ('manual', 'stripe')),
    currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    base_currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    exchange_rate DECIMAL(18, 6) NOT NULL DEFAULT 1.000000 CHECK (exchange_rate > 0),
    amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    payment_reference VARCHAR(120),
    external_reference VARCHAR(255),
    external_session_id VARCHAR(255),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'applied'
        CHECK (status IN ('applied', 'cancelled')),
    notes TEXT,
    provider_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
    created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.generated_reports (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
    report_type VARCHAR(30) NOT NULL CHECK (report_type IN ('ventas', 'ingresos', 'itbis', 'clientes', 'productos', '606', '607')),
    report_name VARCHAR(120) NOT NULL,
    format VARCHAR(20) NOT NULL CHECK (format IN ('pdf', 'excel', 'csv', 'txt')),
    period_start DATE,
    period_end DATE,
    filters JSONB NOT NULL DEFAULT '{}'::JSONB,
    summary JSONB NOT NULL DEFAULT '{}'::JSONB,
    payload JSONB NOT NULL DEFAULT '{}'::JSONB,
    row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'failed')),
    file_name VARCHAR(255),
    file_url VARCHAR(500),
    generated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 6. INDICES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_users_company ON public.users(company_id);
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users(rol_id);
CREATE INDEX IF NOT EXISTS idx_users_active ON public.users(is_active);
CREATE INDEX IF NOT EXISTS idx_company_users_company ON public.company_users(company_id);
CREATE INDEX IF NOT EXISTS idx_company_users_user ON public.company_users(user_id);
CREATE INDEX IF NOT EXISTS idx_companies_rnc ON public.companies(rnc);
CREATE INDEX IF NOT EXISTS idx_companies_active ON public.companies(is_active);
CREATE INDEX IF NOT EXISTS idx_company_settings_currency ON public.company_settings(currency);
CREATE INDEX IF NOT EXISTS idx_branches_company ON public.branches(company_id);
CREATE INDEX IF NOT EXISTS idx_branches_active ON public.branches(is_active);
CREATE INDEX IF NOT EXISTS idx_customers_company ON public.customers(company_id);
CREATE INDEX IF NOT EXISTS idx_customers_id_number ON public.customers(id_number);
CREATE INDEX IF NOT EXISTS idx_customers_active ON public.customers(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_company ON public.categories(company_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique_name_company
    ON public.categories (LOWER(name), COALESCE(company_id, 0))
    WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_products_company ON public.products(company_id);
CREATE INDEX IF NOT EXISTS idx_products_branch ON public.products(branch_id);
CREATE INDEX IF NOT EXISTS idx_products_company_branch ON public.products(company_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_products_code ON public.products(code);
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_type ON public.products(type);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active);
CREATE INDEX IF NOT EXISTS idx_invoices_company ON public.invoices(company_id);
CREATE INDEX IF NOT EXISTS idx_invoices_branch ON public.invoices(branch_id);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON public.invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_number ON public.invoices(invoice_number);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON public.invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_date ON public.invoices(issue_date);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON public.invoice_items(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_product ON public.invoice_items(product_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_company ON public.credit_notes(company_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_invoice ON public.credit_notes(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_audit_invoice ON public.invoice_audit(invoice_id);
CREATE INDEX IF NOT EXISTS idx_invoice_audit_user ON public.invoice_audit(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_company ON public.payments(company_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON public.payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON public.payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON public.payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_method ON public.payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON public.payments(payment_reference);
CREATE INDEX IF NOT EXISTS idx_payments_payment_source ON public.payments(payment_source);
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_external_reference
    ON public.payments(external_reference)
    WHERE external_reference IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_external_session_id
    ON public.payments(external_session_id)
    WHERE external_session_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_generated_reports_company ON public.generated_reports(company_id);
CREATE INDEX IF NOT EXISTS idx_generated_reports_type ON public.generated_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_generated_reports_format ON public.generated_reports(format);
CREATE INDEX IF NOT EXISTS idx_generated_reports_created_at ON public.generated_reports(created_at);
CREATE INDEX IF NOT EXISTS idx_user_preferences_language ON public.user_preferences(language);

-- ============================================================
-- 7. FUNCIONES GENERICAS Y TRIGGERS
-- ============================================================

CREATE OR REPLACE FUNCTION public.update_generic_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_metadata_first_name(metadata JSONB)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    full_name TEXT := NULLIF(BTRIM(COALESCE(metadata ->> 'full_name', metadata ->> 'name', '')), '');
BEGIN
    RETURN COALESCE(
        NULLIF(BTRIM(metadata ->> 'first_name'), ''),
        NULLIF(BTRIM(metadata ->> 'given_name'), ''),
        CASE WHEN full_name IS NULL THEN NULL ELSE split_part(full_name, ' ', 1) END
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.auth_metadata_last_name(metadata JSONB)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    full_name TEXT := NULLIF(BTRIM(COALESCE(metadata ->> 'full_name', metadata ->> 'name', '')), '');
BEGIN
    RETURN COALESCE(
        NULLIF(BTRIM(metadata ->> 'last_name'), ''),
        NULLIF(BTRIM(metadata ->> 'family_name'), ''),
        CASE
            WHEN full_name IS NULL OR POSITION(' ' IN full_name) = 0 THEN NULL
            ELSE NULLIF(BTRIM(SUBSTR(full_name, POSITION(' ' IN full_name) + 1)), '')
        END
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_metadata JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::JSONB);
BEGIN
    INSERT INTO public.users (
        id, email, first_name, last_name, phone, avatar_url,
        is_active, is_super_admin, created_at, updated_at
    )
    VALUES (
        NEW.id,
        NEW.email,
        public.auth_metadata_first_name(v_metadata),
        public.auth_metadata_last_name(v_metadata),
        NULLIF(BTRIM(v_metadata ->> 'phone'), ''),
        COALESCE(NULLIF(BTRIM(v_metadata ->> 'avatar_url'), ''), NULLIF(BTRIM(v_metadata ->> 'picture'), '')),
        TRUE,
        FALSE,
        COALESCE(NEW.created_at, NOW()),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        first_name = COALESCE(EXCLUDED.first_name, public.users.first_name),
        last_name = COALESCE(EXCLUDED.last_name, public.users.last_name),
        phone = COALESCE(EXCLUDED.phone, public.users.phone),
        avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
        updated_at = NOW();

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_metadata JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::JSONB);
BEGIN
    UPDATE public.users
    SET
        email = NEW.email,
        first_name = COALESCE(public.auth_metadata_first_name(v_metadata), first_name),
        last_name = COALESCE(public.auth_metadata_last_name(v_metadata), last_name),
        phone = COALESCE(NULLIF(BTRIM(v_metadata ->> 'phone'), ''), phone),
        avatar_url = COALESCE(NULLIF(BTRIM(v_metadata ->> 'avatar_url'), ''), NULLIF(BTRIM(v_metadata ->> 'picture'), ''), avatar_url),
        updated_at = NOW()
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_single_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.is_owner = TRUE THEN
        IF EXISTS (
            SELECT 1
            FROM public.company_users
            WHERE company_id = NEW.company_id
              AND is_owner = TRUE
              AND id <> COALESCE(NEW.id, -1)
        ) THEN
            RAISE EXCEPTION 'A company can only have one owner';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_main_branch()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.is_main = TRUE THEN
        UPDATE public.branches
        SET is_main = FALSE,
            updated_at = NOW()
        WHERE company_id = NEW.company_id
          AND id <> COALESCE(NEW.id, -1)
          AND is_main = TRUE;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_main_branch()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_branch_count INTEGER;
    v_code VARCHAR(20);
    v_series VARCHAR(20);
BEGIN
    SELECT COALESCE(COUNT(*), 0) + 1
    INTO v_branch_count
    FROM public.branches
    WHERE company_id = NEW.id;

    v_code := 'HQ' || LPAD(v_branch_count::TEXT, 2, '0');
    v_series := 'B' || LPAD(v_branch_count::TEXT, 2, '0');

    INSERT INTO public.branches (
        company_id, name, code, address, phone, email, ncf_series,
        warehouse, is_main, is_active
    )
    VALUES (
        NEW.id,
        'Main Office',
        v_code,
        COALESCE(NEW.address, ''),
        COALESCE(NEW.phone, ''),
        COALESCE(NEW.email, ''),
        v_series,
        TRUE,
        TRUE,
        TRUE
    );

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_company_with_owner(
    p_user_id UUID,
    p_rnc VARCHAR(11),
    p_legal_name VARCHAR(255),
    p_trade_name VARCHAR(255),
    p_address TEXT,
    p_phone VARCHAR(20),
    p_email VARCHAR(120),
    p_tax_regime VARCHAR(50)
)
RETURNS TABLE (company_id BIGINT, success BOOLEAN, message TEXT)
LANGUAGE plpgsql
AS $$
DECLARE
    v_company_id BIGINT;
BEGIN
    INSERT INTO public.companies (
        rnc, legal_name, trade_name, address, phone, email, tax_regime, is_active
    )
    VALUES (
        p_rnc, p_legal_name, p_trade_name, p_address, p_phone, p_email, p_tax_regime, TRUE
    )
    RETURNING id INTO v_company_id;

    INSERT INTO public.company_users (
        company_id, user_id, company_role, is_owner
    )
    VALUES (
        v_company_id, p_user_id, 'owner', TRUE
    );

    UPDATE public.users
    SET company_id = v_company_id,
        updated_at = NOW()
    WHERE id = p_user_id;

    RETURN QUERY SELECT v_company_id, TRUE, 'Company created successfully'::TEXT;
EXCEPTION
    WHEN OTHERS THEN
        RETURN QUERY SELECT NULL::BIGINT, FALSE, SQLERRM::TEXT;
END;
$$;

CREATE OR REPLACE FUNCTION public.is_company_admin(
    p_user_id UUID,
    p_company_id BIGINT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM public.company_users
        WHERE user_id = p_user_id
          AND company_id = p_company_id
          AND company_role IN ('owner', 'admin')
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_role_in_company(
    p_user_id UUID,
    p_company_id BIGINT
)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_role TEXT;
BEGIN
    SELECT company_role
    INTO v_role
    FROM public.company_users
    WHERE user_id = p_user_id
      AND company_id = p_company_id
    LIMIT 1;

    RETURN COALESCE(v_role, 'no_access');
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_invoice_number(p_branch_id BIGINT)
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
    v_sequence RECORD;
    v_new_number INTEGER;
BEGIN
    SELECT *
    INTO v_sequence
    FROM public.invoice_sequences
    WHERE branch_id = p_branch_id
      AND is_active = TRUE
      AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
    ORDER BY created_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No active sequence found for this branch';
    END IF;

    v_new_number := v_sequence.current_number + 1;

    IF v_new_number > v_sequence.end_number THEN
        RAISE EXCEPTION 'Sequence exhausted. Current: %, Limit: %',
            v_sequence.current_number, v_sequence.end_number;
    END IF;

    UPDATE public.invoice_sequences
    SET current_number = v_new_number,
        updated_at = NOW()
    WHERE id = v_sequence.id;

    RETURN UPPER(v_sequence.prefix) || '-' || LPAD(v_new_number::TEXT, 8, '0');
END;
$$;

CREATE OR REPLACE FUNCTION public.recalculate_invoice_totals()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_invoice_id BIGINT;
    v_subtotal DECIMAL(15, 2);
    v_taxable_subtotal DECIMAL(15, 2);
    v_exempt_subtotal DECIMAL(15, 2);
    v_tax_amount DECIMAL(15, 2);
    v_subtotal_base DECIMAL(15, 2);
    v_taxable_subtotal_base DECIMAL(15, 2);
    v_exempt_subtotal_base DECIMAL(15, 2);
    v_tax_amount_base DECIMAL(15, 2);
    v_total_base DECIMAL(15, 2);
    v_discount_amount DECIMAL(15, 2);
    v_retention_rate DECIMAL(5, 2);
    v_retention_amount DECIMAL(15, 2);
    v_retention_amount_base DECIMAL(15, 2);
    v_gross_total DECIMAL(15, 2);
    v_gross_total_base DECIMAL(15, 2);
BEGIN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);

    SELECT
        COALESCE(SUM(ii.subtotal), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = TRUE AND COALESCE(ii.is_tax_exempt, FALSE) = FALSE THEN ii.subtotal ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = FALSE OR COALESCE(ii.is_tax_exempt, FALSE) = TRUE THEN ii.subtotal ELSE 0 END), 0),
        COALESCE(SUM(ii.tax_amount), 0),
        COALESCE(SUM(ii.subtotal_base), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = TRUE AND COALESCE(ii.is_tax_exempt, FALSE) = FALSE THEN ii.subtotal_base ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = FALSE OR COALESCE(ii.is_tax_exempt, FALSE) = TRUE THEN ii.subtotal_base ELSE 0 END), 0),
        COALESCE(SUM(ii.tax_amount_base), 0),
        COALESCE(SUM(ii.total_base), 0)
    INTO
        v_subtotal,
        v_taxable_subtotal,
        v_exempt_subtotal,
        v_tax_amount,
        v_subtotal_base,
        v_taxable_subtotal_base,
        v_exempt_subtotal_base,
        v_tax_amount_base,
        v_total_base
    FROM public.invoice_items ii
    WHERE ii.invoice_id = v_invoice_id;

    SELECT COALESCE(discount_amount, 0), COALESCE(retention_rate, 0)
    INTO v_discount_amount, v_retention_rate
    FROM public.invoices
    WHERE id = v_invoice_id;

    v_gross_total := COALESCE(v_subtotal, 0) + COALESCE(v_tax_amount, 0) - COALESCE(v_discount_amount, 0);
    v_gross_total_base := COALESCE(v_subtotal_base, 0) + COALESCE(v_tax_amount_base, 0) - COALESCE(v_discount_amount, 0);
    v_retention_amount := ROUND(COALESCE(v_taxable_subtotal, 0) * COALESCE(v_retention_rate, 0) / 100.0, 2);
    v_retention_amount_base := ROUND(COALESCE(v_taxable_subtotal_base, 0) * COALESCE(v_retention_rate, 0) / 100.0, 2);

    UPDATE public.invoices
    SET
        subtotal = COALESCE(v_subtotal, 0),
        taxable_subtotal = COALESCE(v_taxable_subtotal, 0),
        exempt_subtotal = COALESCE(v_exempt_subtotal, 0),
        tax_amount = COALESCE(v_tax_amount, 0),
        retention_amount = COALESCE(v_retention_amount, 0),
        gross_total = COALESCE(v_gross_total, 0),
        total = COALESCE(v_gross_total, 0) - COALESCE(v_retention_amount, 0),
        subtotal_base = COALESCE(v_subtotal_base, 0),
        taxable_subtotal_base = COALESCE(v_taxable_subtotal_base, 0),
        exempt_subtotal_base = COALESCE(v_exempt_subtotal_base, 0),
        tax_amount_base = COALESCE(v_tax_amount_base, 0),
        retention_amount_base = COALESCE(v_retention_amount_base, 0),
        gross_total_base = COALESCE(v_gross_total_base, 0),
        total_base = COALESCE(v_gross_total_base, 0) - COALESCE(v_retention_amount_base, 0),
        updated_at = NOW()
    WHERE id = v_invoice_id;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_product_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_product RECORD;
    v_invoice_status TEXT;
    v_available NUMERIC;
BEGIN
    SELECT status INTO v_invoice_status
    FROM public.invoices
    WHERE id = NEW.invoice_id;

    IF v_invoice_status = 'voided' THEN
        RETURN NEW;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = NEW.product_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Product % not found', NEW.product_id;
    END IF;

    IF COALESCE(v_product.track_stock, FALSE) = FALSE THEN
        RETURN NEW;
    END IF;

    v_available := COALESCE(v_product.stock, 0);

    IF TG_OP = 'UPDATE' AND OLD.product_id = NEW.product_id THEN
        v_available := v_available + COALESCE(OLD.quantity, 0);
    END IF;

    IF v_available < COALESCE(NEW.quantity, 0) THEN
        RAISE EXCEPTION 'Insufficient stock for %. Available: %, Requested: %',
            v_product.name, v_available, NEW.quantity;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_product_stock_from_invoice_item()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_old_status TEXT;
    v_new_status TEXT;
    v_old_track BOOLEAN;
    v_new_track BOOLEAN;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        SELECT status INTO v_old_status FROM public.invoices WHERE id = OLD.invoice_id;
        SELECT COALESCE(track_stock, FALSE) INTO v_old_track FROM public.products WHERE id = OLD.product_id;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT status INTO v_new_status FROM public.invoices WHERE id = NEW.invoice_id;
        SELECT COALESCE(track_stock, FALSE) INTO v_new_track FROM public.products WHERE id = NEW.product_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF COALESCE(v_new_status, '') <> 'voided' AND COALESCE(v_new_track, FALSE) THEN
            UPDATE public.products
            SET stock = stock - COALESCE(NEW.quantity, 0),
                updated_at = NOW()
            WHERE id = NEW.product_id;
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF COALESCE(v_old_status, '') <> 'voided' AND COALESCE(v_old_track, FALSE) THEN
            UPDATE public.products
            SET stock = stock + COALESCE(OLD.quantity, 0),
                updated_at = NOW()
            WHERE id = OLD.product_id;
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.product_id = NEW.product_id AND OLD.invoice_id = NEW.invoice_id THEN
        IF COALESCE(v_old_status, '') <> 'voided' AND COALESCE(v_old_track, FALSE) THEN
            UPDATE public.products
            SET stock = stock + COALESCE(OLD.quantity, 0) - COALESCE(NEW.quantity, 0),
                updated_at = NOW()
            WHERE id = OLD.product_id;
        END IF;
        RETURN NEW;
    END IF;

    IF COALESCE(v_old_status, '') <> 'voided' AND COALESCE(v_old_track, FALSE) THEN
        UPDATE public.products
        SET stock = stock + COALESCE(OLD.quantity, 0),
            updated_at = NOW()
        WHERE id = OLD.product_id;
    END IF;

    IF COALESCE(v_new_status, '') <> 'voided' AND COALESCE(v_new_track, FALSE) THEN
        UPDATE public.products
        SET stock = stock - COALESCE(NEW.quantity, 0),
            updated_at = NOW()
        WHERE id = NEW.product_id;
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_product_stock()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.status = 'voided' AND OLD.status <> 'voided' THEN
        UPDATE public.products p
        SET stock = stock + ii.quantity,
            updated_at = NOW()
        FROM public.invoice_items ii
        WHERE ii.invoice_id = NEW.id
          AND ii.product_id = p.id
          AND p.track_stock = TRUE;
    END IF;

    RETURN NEW;
END;
$$;

-- ============================================================
-- 8. TRIGGERS
-- ============================================================

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_created();

DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email, raw_user_meta_data ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_updated();

DROP TRIGGER IF EXISTS trigger_validate_single_owner ON public.company_users;
CREATE TRIGGER trigger_validate_single_owner
    BEFORE INSERT OR UPDATE ON public.company_users
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_single_owner();

DROP TRIGGER IF EXISTS trigger_validate_main_branch ON public.branches;
CREATE TRIGGER trigger_validate_main_branch
    BEFORE INSERT OR UPDATE ON public.branches
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_main_branch();

DROP TRIGGER IF EXISTS trigger_create_main_branch ON public.companies;
CREATE TRIGGER trigger_create_main_branch
    AFTER INSERT ON public.companies
    FOR EACH ROW
    EXECUTE FUNCTION public.create_main_branch();

DROP TRIGGER IF EXISTS trigger_validate_stock ON public.invoice_items;
CREATE TRIGGER trigger_validate_stock
    BEFORE INSERT OR UPDATE ON public.invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION public.validate_product_stock();

DROP TRIGGER IF EXISTS trigger_sync_stock ON public.invoice_items;
CREATE TRIGGER trigger_sync_stock
    AFTER INSERT OR UPDATE OR DELETE ON public.invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION public.sync_product_stock_from_invoice_item();

DROP TRIGGER IF EXISTS trigger_restore_stock ON public.invoices;
CREATE TRIGGER trigger_restore_stock
    AFTER UPDATE ON public.invoices
    FOR EACH ROW
    WHEN (NEW.status = 'voided' AND OLD.status <> 'voided')
    EXECUTE FUNCTION public.restore_product_stock();

DROP TRIGGER IF EXISTS trigger_recalculate_totals_insert ON public.invoice_items;
CREATE TRIGGER trigger_recalculate_totals_insert
    AFTER INSERT ON public.invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION public.recalculate_invoice_totals();

DROP TRIGGER IF EXISTS trigger_recalculate_totals_update ON public.invoice_items;
CREATE TRIGGER trigger_recalculate_totals_update
    AFTER UPDATE ON public.invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION public.recalculate_invoice_totals();

DROP TRIGGER IF EXISTS trigger_recalculate_totals_delete ON public.invoice_items;
CREATE TRIGGER trigger_recalculate_totals_delete
    AFTER DELETE ON public.invoice_items
    FOR EACH ROW
    EXECUTE FUNCTION public.recalculate_invoice_totals();

DROP TRIGGER IF EXISTS trigger_users_updated_at ON public.users;
CREATE TRIGGER trigger_users_updated_at
    BEFORE UPDATE ON public.users
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_roles_updated_at ON public.roles;
CREATE TRIGGER trigger_roles_updated_at
    BEFORE UPDATE ON public.roles
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_permissions_updated_at ON public.permissions;
CREATE TRIGGER trigger_permissions_updated_at
    BEFORE UPDATE ON public.permissions
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_companies_updated_at ON public.companies;
CREATE TRIGGER trigger_companies_updated_at
    BEFORE UPDATE ON public.companies
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_company_users_updated_at ON public.company_users;
CREATE TRIGGER trigger_company_users_updated_at
    BEFORE UPDATE ON public.company_users
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_company_settings_updated_at ON public.company_settings;
CREATE TRIGGER trigger_company_settings_updated_at
    BEFORE UPDATE ON public.company_settings
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_branches_updated_at ON public.branches;
CREATE TRIGGER trigger_branches_updated_at
    BEFORE UPDATE ON public.branches
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_categories_updated_at ON public.categories;
CREATE TRIGGER trigger_categories_updated_at
    BEFORE UPDATE ON public.categories
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_customers_updated_at ON public.customers;
CREATE TRIGGER trigger_customers_updated_at
    BEFORE UPDATE ON public.customers
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_products_updated_at ON public.products;
CREATE TRIGGER trigger_products_updated_at
    BEFORE UPDATE ON public.products
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_invoice_sequences_updated_at ON public.invoice_sequences;
CREATE TRIGGER trigger_invoice_sequences_updated_at
    BEFORE UPDATE ON public.invoice_sequences
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_invoices_updated_at ON public.invoices;
CREATE TRIGGER trigger_invoices_updated_at
    BEFORE UPDATE ON public.invoices
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_invoice_items_updated_at ON public.invoice_items;
CREATE TRIGGER trigger_invoice_items_updated_at
    BEFORE UPDATE ON public.invoice_items
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_credit_notes_updated_at ON public.credit_notes;
CREATE TRIGGER trigger_credit_notes_updated_at
    BEFORE UPDATE ON public.credit_notes
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_payments_updated_at ON public.payments;
CREATE TRIGGER trigger_payments_updated_at
    BEFORE UPDATE ON public.payments
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_generated_reports_updated_at ON public.generated_reports;
CREATE TRIGGER trigger_generated_reports_updated_at
    BEFORE UPDATE ON public.generated_reports
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER trigger_user_preferences_updated_at
    BEFORE UPDATE ON public.user_preferences
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();

-- ============================================================
-- 9. VISTA DE APOYO
-- ============================================================

CREATE OR REPLACE VIEW public.view_role_permissions AS
SELECT
    r.id AS role_id,
    r.name AS role_name,
    r.description AS role_description,
    p.id AS permission_id,
    p.module,
    p.action,
    p.name AS permission_name,
    p.description AS permission_description
FROM public.roles r
LEFT JOIN public.role_permissions rp ON r.id = rp.role_id
LEFT JOIN public.permissions p ON p.id = rp.permission_id
ORDER BY r.name, p.module, p.action;

-- ============================================================
-- 10. SEMILLAS MINIMAS
-- ============================================================

INSERT INTO public.roles (name, description)
VALUES
    ('admin', 'Administrador global'),
    ('user', 'Usuario base del sistema')
ON CONFLICT (name) DO NOTHING;

INSERT INTO public.permissions (module, action, name, description)
VALUES
    ('dashboard', 'view', 'Dashboard', 'Acceso al dashboard'),
    ('companies', 'manage_company', 'Gestionar empresa', 'Administrar datos generales de empresa'),
    ('companies', 'manage_members', 'Gestionar miembros', 'Administrar miembros y roles'),
    ('branches', 'manage_branches', 'Gestionar sucursales', 'Administrar sucursales'),
    ('settings', 'manage_settings', 'Gestionar configuracion', 'Administrar configuracion operativa'),
    ('reports', 'view_reports', 'Ver reportes', 'Consultar reportes'),
    ('reports', 'manage_reports', 'Generar reportes', 'Generar y exportar reportes'),
    ('payments', 'view_payments', 'Ver pagos', 'Consultar pagos'),
    ('payments', 'manage_payments', 'Gestionar pagos', 'Registrar o actualizar pagos'),
    ('invoices', 'view_invoices', 'Ver facturas', 'Consultar facturas'),
    ('invoices', 'create_invoice', 'Crear factura', 'Emitir facturas'),
    ('invoices', 'manage_credit_notes', 'Notas de credito/debito', 'Emitir notas de ajuste'),
    ('invoices', 'void_invoice', 'Anular factura', 'Anular facturas'),
    ('customers', 'view_customers', 'Ver clientes', 'Consultar clientes'),
    ('customers', 'manage_customers', 'Gestionar clientes', 'Crear y editar clientes'),
    ('products', 'view_products', 'Ver productos', 'Consultar productos'),
    ('products', 'manage_products', 'Gestionar productos', 'Crear y editar productos')
ON CONFLICT (module, action) DO NOTHING;

-- ============================================================
-- 11. BACKFILL DE USUARIOS DESDE auth.users
-- ============================================================

INSERT INTO public.users (
    id, email, first_name, last_name, phone, avatar_url,
    is_active, is_super_admin, created_at, updated_at
)
SELECT
    au.id,
    au.email,
    public.auth_metadata_first_name(COALESCE(au.raw_user_meta_data, '{}'::JSONB)),
    public.auth_metadata_last_name(COALESCE(au.raw_user_meta_data, '{}'::JSONB)),
    NULLIF(BTRIM(COALESCE(au.raw_user_meta_data ->> 'phone', '')), ''),
    COALESCE(
        NULLIF(BTRIM(COALESCE(au.raw_user_meta_data ->> 'avatar_url', '')), ''),
        NULLIF(BTRIM(COALESCE(au.raw_user_meta_data ->> 'picture', '')), '')
    ),
    TRUE,
    FALSE,
    COALESCE(au.created_at, NOW()),
    NOW()
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL;

UPDATE public.users
SET is_super_admin = TRUE
WHERE LOWER(email) = 'erniepichardog@gmail.com';

-- ============================================================
-- 12. STORAGE BUCKETS USADOS POR LA APP
-- ============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('avatars', 'avatars', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']),
    ('avatares-clientes', 'avatares-clientes', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']),
    ('logos-empresas', 'logos-empresas', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']),
    ('productos', 'productos', TRUE, 5242880, ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp'])
ON CONFLICT (id) DO UPDATE
SET
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ============================================================
-- 13. REALTIME
-- Preparado para futuras suscripciones; no se consume hoy en el frontend.
-- ============================================================

DO $$
DECLARE
    target_table TEXT;
BEGIN
    FOREACH target_table IN ARRAY ARRAY[
        'public.companies',
        'public.company_users',
        'public.branches',
        'public.customers',
        'public.products',
        'public.invoices',
        'public.invoice_items',
        'public.credit_notes',
        'public.payments',
        'public.generated_reports',
        'public.company_settings',
        'public.user_preferences'
    ]
    LOOP
        BEGIN
            EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %s', target_table);
        EXCEPTION
            WHEN duplicate_object THEN
                NULL;
            WHEN undefined_object THEN
                NULL;
        END;
    END LOOP;
END $$;

COMMIT;

-- ============================================================
-- 14. VERIFICACION RAPIDA
-- ============================================================

SELECT
    'SCHEMA READY' AS status,
    (SELECT COUNT(*) FROM public.companies) AS total_companies,
    (SELECT COUNT(*) FROM public.branches) AS total_branches,
    (SELECT COUNT(*) FROM public.customers) AS total_customers,
    (SELECT COUNT(*) FROM public.products) AS total_products,
    (SELECT COUNT(*) FROM public.invoices) AS total_invoices,
    (SELECT COUNT(*) FROM public.payments) AS total_payments,
    (SELECT COUNT(*) FROM public.users) AS total_users;
