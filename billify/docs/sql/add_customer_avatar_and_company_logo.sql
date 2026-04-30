-- ============================================================
-- BILLIFY - Avatar de clientes + logos de empresas
-- Ejecutar en Supabase SQL Editor
-- ============================================================

ALTER TABLE IF EXISTS public.customers
  ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500);

ALTER TABLE IF EXISTS public.companies
  ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500);

-- Como Billify sube archivos desde el backend usando la service_role,
-- no hace falta crear policies adicionales para este flujo.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatares-clientes',
  'avatares-clientes',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'logos-empresas',
  'logos-empresas',
  true,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;
