-- ============================================================
-- BILLIFY
-- Migracion: products por sucursal
-- Fecha: 2026-04-22
-- Objetivo:
--   1. Agregar branch_id a products si no existe
--   2. Crear una sucursal principal faltante para empresas con productos pero sin branches
--   3. Asignar cada producto a una sucursal valida
--   4. Cambiar unicidad de code a company_id + branch_id + code
-- ============================================================

BEGIN;

ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS branch_id INTEGER;

WITH companies_without_branch AS (
    SELECT DISTINCT
        p.company_id
    FROM public.products p
    LEFT JOIN public.branches b
        ON b.company_id = p.company_id
    WHERE p.company_id IS NOT NULL
      AND p.branch_id IS NULL
      AND b.id IS NULL
),
company_branch_seed AS (
    SELECT
        c.id AS company_id,
        COALESCE(NULLIF(TRIM(c.address), ''), '') AS address,
        COALESCE(NULLIF(TRIM(c.phone), ''), '') AS phone,
        COALESCE(NULLIF(TRIM(c.email), ''), '') AS email,
        ROW_NUMBER() OVER (ORDER BY c.id) AS sequence_number
    FROM public.companies c
    INNER JOIN companies_without_branch missing
        ON missing.company_id = c.id
)
INSERT INTO public.branches (
    company_id,
    name,
    code,
    address,
    phone,
    email,
    ncf_series,
    warehouse,
    is_main,
    is_active
)
SELECT
    seed.company_id,
    'Main Office',
    'HQ' || LPAD(seed.sequence_number::TEXT, 2, '0'),
    seed.address,
    seed.phone,
    seed.email,
    'B' || LPAD(seed.sequence_number::TEXT, 2, '0'),
    TRUE,
    TRUE,
    TRUE
FROM company_branch_seed seed;

WITH branch_seed AS (
    SELECT DISTINCT ON (company_id)
        company_id,
        id AS branch_id
    FROM public.branches
    ORDER BY company_id, is_main DESC NULLS LAST, id
)
UPDATE public.products AS products
SET branch_id = branch_seed.branch_id
FROM branch_seed
WHERE products.company_id = branch_seed.company_id
  AND products.branch_id IS NULL;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM public.products
        WHERE branch_id IS NULL
    ) THEN
        RAISE EXCEPTION
            'Persisten productos sin branch_id incluso despues de crear sucursales auxiliares. Revisa company_id en esos registros.';
    END IF;
END $$;

ALTER TABLE public.products
ALTER COLUMN branch_id SET NOT NULL;

ALTER TABLE public.products
DROP CONSTRAINT IF EXISTS products_unique_code_company;

ALTER TABLE public.products
DROP CONSTRAINT IF EXISTS products_unique_code_company_branch;

ALTER TABLE public.products
DROP CONSTRAINT IF EXISTS products_branch_id_fkey;

ALTER TABLE public.products
ADD CONSTRAINT products_branch_id_fkey
FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE RESTRICT;

ALTER TABLE public.products
ADD CONSTRAINT products_unique_code_company_branch
UNIQUE (company_id, branch_id, code);

CREATE INDEX IF NOT EXISTS idx_products_branch
ON public.products(branch_id);

CREATE INDEX IF NOT EXISTS idx_products_company_branch
ON public.products(company_id, branch_id);

COMMIT;
