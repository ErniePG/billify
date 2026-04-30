-- ============================================================
-- BILLIFY - REPORTS AND SETTINGS TABLES
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- ------------------------------------------------------------
-- USER PREFERENCES
-- Preferencias personales de experiencia en la app
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY,
    theme VARCHAR(20) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'system')),
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
    language VARCHAR(20) NOT NULL DEFAULT 'es-DO',
    date_format VARCHAR(20) NOT NULL DEFAULT 'dd/mm/yyyy' CHECK (
        date_format IN ('dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd')
    ),
    sidebar_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
    reduce_motion BOOLEAN NOT NULL DEFAULT FALSE,
    show_dashboard_totals BOOLEAN NOT NULL DEFAULT TRUE,
    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    invoice_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    payment_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    report_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    marketing_notifications BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT user_preferences_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_language ON user_preferences(language);


-- ------------------------------------------------------------
-- COMPANY SETTINGS
-- Configuracion operativa de facturacion y correo por empresa
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_settings (
    company_id INTEGER PRIMARY KEY,
    currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 18.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    payment_terms_days INTEGER NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0 AND payment_terms_days <= 365),
    default_invoice_notes TEXT,
    invoice_footer TEXT,
    email_reply_to VARCHAR(120),
    email_cc VARCHAR(120),
    email_signature TEXT,
    invoice_email_subject_template TEXT,
    invoice_email_message_template TEXT,
    payment_receipt_subject_template TEXT,
    payment_receipt_message_template TEXT,
    auto_send_invoice BOOLEAN NOT NULL DEFAULT FALSE,
    attach_pdf_to_email BOOLEAN NOT NULL DEFAULT TRUE,
    send_payment_receipt BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT company_settings_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_company_settings_currency ON company_settings(currency);


-- ------------------------------------------------------------
-- GENERATED REPORTS
-- Historial de reportes con snapshot para descarga posterior
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS generated_reports (
    id BIGSERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL,
    report_type VARCHAR(30) NOT NULL CHECK (
        report_type IN ('ventas', 'ingresos', 'itbis', 'clientes', 'productos', '607')
    ),
    report_name VARCHAR(120) NOT NULL,
    format VARCHAR(20) NOT NULL CHECK (
        format IN ('pdf', 'excel', 'csv', 'txt')
    ),
    period_start DATE,
    period_end DATE,
    filters JSONB NOT NULL DEFAULT '{}'::JSONB,
    summary JSONB NOT NULL DEFAULT '{}'::JSONB,
    payload JSONB NOT NULL DEFAULT '{}'::JSONB,
    row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'failed')),
    file_name VARCHAR(255),
    file_url VARCHAR(500),
    generated_by UUID,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT generated_reports_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    CONSTRAINT generated_reports_generated_by_fkey
        FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_generated_reports_company ON generated_reports(company_id);
CREATE INDEX IF NOT EXISTS idx_generated_reports_type ON generated_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_generated_reports_format ON generated_reports(format);
CREATE INDEX IF NOT EXISTS idx_generated_reports_created_at ON generated_reports(created_at);


-- ------------------------------------------------------------
-- TRIGGER DE updated_at AUTOMATICO
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_generic_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_user_preferences_updated_at ON user_preferences;
CREATE TRIGGER trigger_user_preferences_updated_at
    BEFORE UPDATE ON user_preferences
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_company_settings_updated_at ON company_settings;
CREATE TRIGGER trigger_company_settings_updated_at
    BEFORE UPDATE ON company_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_generated_reports_updated_at ON generated_reports;
CREATE TRIGGER trigger_generated_reports_updated_at
    BEFORE UPDATE ON generated_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

-- ============================================================
-- FIN
-- ============================================================
