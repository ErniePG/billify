-- ============================================================
-- BILLIFY - TAX, MULTI-CURRENCY, PERMISSIONS AND INVENTORY
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- ------------------------------------------------------------
-- COMPANY SETTINGS
-- ------------------------------------------------------------
ALTER TABLE company_settings
    ADD COLUMN IF NOT EXISTS default_retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00
        CHECK (default_retention_rate >= 0 AND default_retention_rate <= 100),
    ADD COLUMN IF NOT EXISTS allow_tax_exempt_customers BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS supported_currencies JSONB NOT NULL DEFAULT '["RD$"]'::JSONB,
    ADD COLUMN IF NOT EXISTS exchange_rates JSONB NOT NULL DEFAULT '{}'::JSONB,
    ADD COLUMN IF NOT EXISTS permission_overrides JSONB NOT NULL DEFAULT '{}'::JSONB;

UPDATE company_settings
SET supported_currencies = jsonb_build_array(COALESCE(NULLIF(currency, ''), 'RD$'))
WHERE supported_currencies IS NULL
   OR supported_currencies = '[]'::JSONB
   OR supported_currencies = '["RD$"]'::JSONB;

UPDATE company_settings
SET exchange_rates = '{}'::JSONB
WHERE exchange_rates IS NULL;

UPDATE company_settings
SET permission_overrides = '{}'::JSONB
WHERE permission_overrides IS NULL;


-- ------------------------------------------------------------
-- CUSTOMERS
-- ------------------------------------------------------------
ALTER TABLE customers
    ADD COLUMN IF NOT EXISTS retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00
        CHECK (retention_rate >= 0 AND retention_rate <= 100),
    ADD COLUMN IF NOT EXISTS preferred_currency VARCHAR(10);

UPDATE customers
SET preferred_currency = NULL
WHERE preferred_currency = '';


-- ------------------------------------------------------------
-- INVOICES
-- total = monto final cobrable luego de retencion
-- gross_total = monto bruto luego de descuento e ITBIS, antes de retencion
-- ------------------------------------------------------------
ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    ADD COLUMN IF NOT EXISTS base_currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    ADD COLUMN IF NOT EXISTS exchange_rate DECIMAL(18, 6) NOT NULL DEFAULT 1.000000
        CHECK (exchange_rate > 0),
    ADD COLUMN IF NOT EXISTS taxable_subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS exempt_subtotal DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS retention_rate DECIMAL(5, 2) NOT NULL DEFAULT 0.00
        CHECK (retention_rate >= 0 AND retention_rate <= 100),
    ADD COLUMN IF NOT EXISTS retention_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS gross_total DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS taxable_subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS exempt_subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS retention_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS gross_total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00;

UPDATE invoices i
SET
    currency = COALESCE(cs.currency, 'RD$'),
    base_currency = COALESCE(cs.currency, 'RD$'),
    exchange_rate = 1.000000,
    taxable_subtotal = CASE WHEN COALESCE(i.tax_amount, 0) > 0 THEN COALESCE(i.subtotal, 0) ELSE 0 END,
    exempt_subtotal = CASE WHEN COALESCE(i.tax_amount, 0) > 0 THEN 0 ELSE COALESCE(i.subtotal, 0) END,
    retention_rate = COALESCE(i.retention_rate, 0),
    retention_amount = COALESCE(i.retention_amount, 0),
    gross_total = COALESCE(i.subtotal, 0) + COALESCE(i.tax_amount, 0) - COALESCE(i.discount_amount, 0),
    subtotal_base = COALESCE(i.subtotal, 0),
    taxable_subtotal_base = CASE WHEN COALESCE(i.tax_amount, 0) > 0 THEN COALESCE(i.subtotal, 0) ELSE 0 END,
    exempt_subtotal_base = CASE WHEN COALESCE(i.tax_amount, 0) > 0 THEN 0 ELSE COALESCE(i.subtotal, 0) END,
    tax_amount_base = COALESCE(i.tax_amount, 0),
    gross_total_base = COALESCE(i.subtotal, 0) + COALESCE(i.tax_amount, 0) - COALESCE(i.discount_amount, 0),
    retention_amount_base = COALESCE(i.retention_amount, 0),
    total_base = COALESCE(i.total, 0)
FROM company_settings cs
WHERE cs.company_id = i.company_id;

UPDATE invoices
SET
    gross_total = COALESCE(subtotal, 0) + COALESCE(tax_amount, 0) - COALESCE(discount_amount, 0),
    total = COALESCE(gross_total, COALESCE(subtotal, 0) + COALESCE(tax_amount, 0) - COALESCE(discount_amount, 0)) - COALESCE(retention_amount, 0),
    gross_total_base = COALESCE(subtotal_base, 0) + COALESCE(tax_amount_base, 0) - COALESCE(discount_amount, 0),
    total_base = COALESCE(gross_total_base, COALESCE(subtotal_base, 0) + COALESCE(tax_amount_base, 0) - COALESCE(discount_amount, 0)) - COALESCE(retention_amount_base, 0)
WHERE true;


-- ------------------------------------------------------------
-- INVOICE ITEMS
-- ------------------------------------------------------------
ALTER TABLE invoice_items
    ADD COLUMN IF NOT EXISTS gross_amount DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS is_tax_exempt BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS subtotal_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS tax_amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS total_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00;

UPDATE invoice_items
SET
    gross_amount = COALESCE(quantity, 0) * COALESCE(unit_price, 0),
    is_tax_exempt = CASE WHEN COALESCE(has_tax, TRUE) = FALSE THEN TRUE ELSE FALSE END,
    subtotal_base = COALESCE(subtotal, 0),
    tax_amount_base = COALESCE(tax_amount, 0),
    total_base = COALESCE(total, 0)
WHERE true;


-- ------------------------------------------------------------
-- PAYMENTS
-- ------------------------------------------------------------
ALTER TABLE payments
    ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    ADD COLUMN IF NOT EXISTS base_currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    ADD COLUMN IF NOT EXISTS exchange_rate DECIMAL(18, 6) NOT NULL DEFAULT 1.000000
        CHECK (exchange_rate > 0),
    ADD COLUMN IF NOT EXISTS amount_base DECIMAL(15, 2) NOT NULL DEFAULT 0.00;

UPDATE payments p
SET
    currency = COALESCE(i.currency, cs.currency, 'RD$'),
    base_currency = COALESCE(i.base_currency, cs.currency, 'RD$'),
    exchange_rate = COALESCE(i.exchange_rate, 1.000000),
    amount_base = CASE
        WHEN COALESCE(i.exchange_rate, 1.000000) = 1.000000 THEN COALESCE(p.amount, 0)
        ELSE ROUND(COALESCE(p.amount, 0) * COALESCE(i.exchange_rate, 1.000000), 2)
    END
FROM invoices i
LEFT JOIN company_settings cs ON cs.company_id = i.company_id
WHERE i.id = p.invoice_id;


-- ------------------------------------------------------------
-- INVOICE TOTAL RECALCULATION
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS recalculate_invoice_totals() CASCADE;

CREATE OR REPLACE FUNCTION recalculate_invoice_totals()
RETURNS TRIGGER AS $$
DECLARE
    v_invoice_id BIGINT;
    v_subtotal DECIMAL(15, 2);
    v_taxable_subtotal DECIMAL(15, 2);
    v_exempt_subtotal DECIMAL(15, 2);
    v_tax_amount DECIMAL(15, 2);
    v_gross_total DECIMAL(15, 2);
    v_subtotal_base DECIMAL(15, 2);
    v_taxable_subtotal_base DECIMAL(15, 2);
    v_exempt_subtotal_base DECIMAL(15, 2);
    v_tax_amount_base DECIMAL(15, 2);
    v_gross_total_base DECIMAL(15, 2);
    v_discount_amount DECIMAL(15, 2);
    v_retention_rate DECIMAL(5, 2);
    v_retention_amount DECIMAL(15, 2);
    v_retention_amount_base DECIMAL(15, 2);
BEGIN
    v_invoice_id := COALESCE(NEW.invoice_id, OLD.invoice_id);

    SELECT
        COALESCE(SUM(ii.subtotal), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = TRUE AND COALESCE(ii.is_tax_exempt, FALSE) = FALSE THEN ii.subtotal ELSE 0 END), 0),
        COALESCE(SUM(CASE WHEN COALESCE(ii.has_tax, TRUE) = FALSE OR COALESCE(ii.is_tax_exempt, FALSE) = TRUE THEN ii.subtotal ELSE 0 END), 0),
        COALESCE(SUM(ii.tax_amount), 0),
        COALESCE(SUM(ii.total), 0),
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
        v_gross_total,
        v_subtotal_base,
        v_taxable_subtotal_base,
        v_exempt_subtotal_base,
        v_tax_amount_base,
        v_gross_total_base
    FROM invoice_items ii
    WHERE ii.invoice_id = v_invoice_id;

    SELECT
        COALESCE(discount_amount, 0),
        COALESCE(retention_rate, 0)
    INTO
        v_discount_amount,
        v_retention_rate
    FROM invoices
    WHERE id = v_invoice_id;

    v_gross_total := COALESCE(v_subtotal, 0) + COALESCE(v_tax_amount, 0) - COALESCE(v_discount_amount, 0);
    v_gross_total_base := COALESCE(v_subtotal_base, 0) + COALESCE(v_tax_amount_base, 0) - COALESCE(v_discount_amount, 0);
    v_retention_amount := ROUND(COALESCE(v_taxable_subtotal, 0) * COALESCE(v_retention_rate, 0) / 100.0, 2);
    v_retention_amount_base := ROUND(COALESCE(v_taxable_subtotal_base, 0) * COALESCE(v_retention_rate, 0) / 100.0, 2);

    UPDATE invoices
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
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_recalculate_totals_insert ON invoice_items;
CREATE TRIGGER trigger_recalculate_totals_insert
    AFTER INSERT ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();

DROP TRIGGER IF EXISTS trigger_recalculate_totals_update ON invoice_items;
CREATE TRIGGER trigger_recalculate_totals_update
    AFTER UPDATE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();

DROP TRIGGER IF EXISTS trigger_recalculate_totals_delete ON invoice_items;
CREATE TRIGGER trigger_recalculate_totals_delete
    AFTER DELETE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();


-- ------------------------------------------------------------
-- STOCK VALIDATION AND RECONCILIATION
-- ------------------------------------------------------------
DROP FUNCTION IF EXISTS validate_product_stock() CASCADE;
DROP FUNCTION IF EXISTS deduct_product_stock() CASCADE;
DROP FUNCTION IF EXISTS restore_product_stock() CASCADE;

CREATE OR REPLACE FUNCTION validate_product_stock()
RETURNS TRIGGER AS $$
DECLARE
    v_product RECORD;
    v_invoice_status TEXT;
    v_available NUMERIC;
BEGIN
    SELECT status INTO v_invoice_status
    FROM invoices
    WHERE id = NEW.invoice_id;

    IF v_invoice_status = 'voided' THEN
        RETURN NEW;
    END IF;

    SELECT * INTO v_product
    FROM products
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
        RAISE EXCEPTION
            'Insufficient stock for %. Available: %, Requested: %',
            v_product.name,
            v_available,
            NEW.quantity;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION sync_product_stock_from_invoice_item()
RETURNS TRIGGER AS $$
DECLARE
    v_old_product RECORD;
    v_new_product RECORD;
    v_old_invoice_status TEXT;
    v_new_invoice_status TEXT;
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        SELECT status INTO v_old_invoice_status
        FROM invoices
        WHERE id = OLD.invoice_id;

        SELECT * INTO v_old_product
        FROM products
        WHERE id = OLD.product_id;
    END IF;

    IF TG_OP IN ('INSERT', 'UPDATE') THEN
        SELECT status INTO v_new_invoice_status
        FROM invoices
        WHERE id = NEW.invoice_id;

        SELECT * INTO v_new_product
        FROM products
        WHERE id = NEW.product_id;
    END IF;

    IF TG_OP = 'INSERT' THEN
        IF COALESCE(v_new_invoice_status, '') <> 'voided' AND COALESCE(v_new_product.track_stock, FALSE) THEN
            UPDATE products
            SET stock = stock - COALESCE(NEW.quantity, 0),
                updated_at = NOW()
            WHERE id = NEW.product_id;
        END IF;
        RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
        IF COALESCE(v_old_invoice_status, '') <> 'voided' AND COALESCE(v_old_product.track_stock, FALSE) THEN
            UPDATE products
            SET stock = stock + COALESCE(OLD.quantity, 0),
                updated_at = NOW()
            WHERE id = OLD.product_id;
        END IF;
        RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.product_id = NEW.product_id AND OLD.invoice_id = NEW.invoice_id THEN
            IF COALESCE(v_old_invoice_status, '') <> 'voided' AND COALESCE(v_old_product.track_stock, FALSE) THEN
                UPDATE products
                SET stock = stock + COALESCE(OLD.quantity, 0) - COALESCE(NEW.quantity, 0),
                    updated_at = NOW()
                WHERE id = OLD.product_id;
            ELSIF COALESCE(v_new_invoice_status, '') <> 'voided' AND COALESCE(v_new_product.track_stock, FALSE) THEN
                UPDATE products
                SET stock = stock - COALESCE(NEW.quantity, 0),
                    updated_at = NOW()
                WHERE id = NEW.product_id;
            END IF;
            RETURN NEW;
        END IF;

        IF COALESCE(v_old_invoice_status, '') <> 'voided' AND COALESCE(v_old_product.track_stock, FALSE) THEN
            UPDATE products
            SET stock = stock + COALESCE(OLD.quantity, 0),
                updated_at = NOW()
            WHERE id = OLD.product_id;
        END IF;

        IF COALESCE(v_new_invoice_status, '') <> 'voided' AND COALESCE(v_new_product.track_stock, FALSE) THEN
            UPDATE products
            SET stock = stock - COALESCE(NEW.quantity, 0),
                updated_at = NOW()
            WHERE id = NEW.product_id;
        END IF;

        RETURN NEW;
    END IF;

    RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION restore_product_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'voided' AND OLD.status != 'voided' THEN
        UPDATE products p
        SET stock = stock + ii.quantity,
            updated_at = NOW()
        FROM invoice_items ii
        WHERE ii.invoice_id = NEW.id
          AND ii.product_id = p.id
          AND p.track_stock = TRUE;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_validate_stock ON invoice_items;
CREATE TRIGGER trigger_validate_stock
    BEFORE INSERT OR UPDATE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION validate_product_stock();

DROP TRIGGER IF EXISTS trigger_deduct_stock ON invoice_items;
DROP TRIGGER IF EXISTS trigger_sync_stock ON invoice_items;
CREATE TRIGGER trigger_sync_stock
    AFTER INSERT OR UPDATE OR DELETE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION sync_product_stock_from_invoice_item();

DROP TRIGGER IF EXISTS trigger_restore_stock ON invoices;
CREATE TRIGGER trigger_restore_stock
    AFTER UPDATE ON invoices
    FOR EACH ROW
    WHEN (NEW.status = 'voided' AND OLD.status != 'voided')
    EXECUTE FUNCTION restore_product_stock();

-- ============================================================
-- FIN
-- ============================================================
