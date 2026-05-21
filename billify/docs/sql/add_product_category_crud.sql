-- Habilita categorias propias por empresa para el CRUD del catalogo comercial.
-- Las categorias existentes quedan como globales porque company_id permanece NULL.

ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS company_id BIGINT REFERENCES public.companies(id) ON DELETE CASCADE;

ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS description TEXT;

ALTER TABLE public.categories
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_categories_company ON public.categories(company_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_unique_name_company
    ON public.categories (LOWER(name), COALESCE(company_id, 0))
    WHERE is_active = TRUE;
