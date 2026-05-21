-- Unidades de medida editables, ITBIS cerrado a 16/18 y guardas de margen.
-- Ejecutar en Supabase SQL Editor.

CREATE TABLE IF NOT EXISTS public.product_units (
    id BIGSERIAL PRIMARY KEY,
    company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE,
    code VARCHAR(50) NOT NULL,
    name VARCHAR(120) NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.products
    ALTER COLUMN unit_of_measure TYPE VARCHAR(50);

ALTER TABLE public.invoice_items
    ALTER COLUMN unit_of_measure TYPE VARCHAR(50);

CREATE INDEX IF NOT EXISTS idx_product_units_company
    ON public.product_units(company_id);

CREATE INDEX IF NOT EXISTS idx_product_units_active
    ON public.product_units(is_active);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_units_unique_code_company
    ON public.product_units (LOWER(code), COALESCE(company_id, 0))
    WHERE is_active = TRUE;

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_units_unique_name_company
    ON public.product_units (LOWER(name), COALESCE(company_id, 0))
    WHERE is_active = TRUE;

INSERT INTO public.product_units (company_id, code, name, description)
SELECT NULL, seed.code, seed.name, seed.description
FROM (
    VALUES
        ('unidad', 'Unidad', 'Unidad individual'),
        ('caja', 'Caja', 'Caja o empaque'),
        ('kg', 'Kilogramo', 'Peso en kilogramos'),
        ('lb', 'Libra', 'Peso en libras'),
        ('metro', 'Metro', 'Longitud en metros'),
        ('litro', 'Litro', 'Volumen en litros'),
        ('hora', 'Hora', 'Tiempo facturado por hora'),
        ('servicio', 'Servicio', 'Servicio prestado')
) AS seed(code, name, description)
WHERE NOT EXISTS (
    SELECT 1
    FROM public.product_units existing
    WHERE existing.company_id IS NULL
      AND LOWER(existing.code) = LOWER(seed.code)
      AND existing.is_active = TRUE
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'products_cost_not_greater_than_price'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
            ADD CONSTRAINT products_cost_not_greater_than_price
            CHECK (cost <= price) NOT VALID;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'products_tax_rate_allowed_itbis'
          AND conrelid = 'public.products'::regclass
    ) THEN
        ALTER TABLE public.products
            ADD CONSTRAINT products_tax_rate_allowed_itbis
            CHECK (has_tax = FALSE OR tax_rate IN (16.00, 18.00)) NOT VALID;
    END IF;

    IF EXISTS (
        SELECT 1
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = 'company_settings'
    ) AND NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'company_settings_tax_rate_allowed_itbis'
          AND conrelid = 'public.company_settings'::regclass
    ) THEN
        ALTER TABLE public.company_settings
            ADD CONSTRAINT company_settings_tax_rate_allowed_itbis
            CHECK (tax_rate IN (16.00, 18.00)) NOT VALID;
    END IF;
END $$;

DROP TRIGGER IF EXISTS trigger_product_units_updated_at ON public.product_units;
CREATE TRIGGER trigger_product_units_updated_at
    BEFORE UPDATE ON public.product_units
    FOR EACH ROW EXECUTE FUNCTION public.update_generic_updated_at();
