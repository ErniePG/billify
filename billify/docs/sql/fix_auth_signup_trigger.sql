-- ============================================================
-- BILLIFY - FIX AUTH SIGNUP TRIGGER
-- Repara el error: "Database error saving new user"
-- y sincroniza correctamente metadata de Google OAuth.
-- Ejecutar en Supabase SQL Editor
-- ============================================================

-- 1. Verificar que public.users use UUID como PK
DO $$
DECLARE
    v_id_type TEXT;
BEGIN
    SELECT data_type
    INTO v_id_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND column_name = 'id';

    IF v_id_type IS NULL THEN
        RAISE EXCEPTION 'La tabla public.users no tiene la columna id.';
    END IF;

    IF v_id_type <> 'uuid' THEN
        RAISE EXCEPTION 'public.users.id debe ser UUID. Tipo actual: %', v_id_type;
    END IF;
END $$;


-- 2. Asegurar columnas minimas usadas por la app
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS first_name VARCHAR(100);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_name VARCHAR(100);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS rol_id INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS company_id INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();


-- 3. Eliminar triggers y funciones viejas que suelen romper el signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
DROP TRIGGER IF EXISTS trigger_handle_new_user ON auth.users;
DROP TRIGGER IF EXISTS trigger_create_user_profile ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_created() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_updated() CASCADE;
DROP FUNCTION IF EXISTS public.auth_metadata_first_name(JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.auth_metadata_last_name(JSONB) CASCADE;


-- 4. Helpers para metadata clasica y Google OAuth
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
        CASE
            WHEN full_name IS NULL THEN NULL
            ELSE split_part(full_name, ' ', 1)
        END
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
            WHEN full_name IS NULL OR position(' ' in full_name) = 0 THEN NULL
            ELSE NULLIF(BTRIM(substr(full_name, position(' ' in full_name) + 1)), '')
        END
    );
END;
$$;


-- 5. Crear funcion segura para insertar o reparar el perfil publico
CREATE OR REPLACE FUNCTION public.handle_auth_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_metadata JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
    INSERT INTO public.users (
        id,
        email,
        first_name,
        last_name,
        phone,
        avatar_url,
        is_active,
        is_super_admin,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        NEW.email,
        public.auth_metadata_first_name(v_metadata),
        public.auth_metadata_last_name(v_metadata),
        NULLIF(BTRIM(v_metadata ->> 'phone'), ''),
        COALESCE(
            NULLIF(BTRIM(v_metadata ->> 'avatar_url'), ''),
            NULLIF(BTRIM(v_metadata ->> 'picture'), '')
        ),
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


-- 6. Mantener sincronizado email y metadata cuando el auth user cambie
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_metadata JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
    UPDATE public.users
    SET
        email = NEW.email,
        first_name = COALESCE(public.auth_metadata_first_name(v_metadata), first_name),
        last_name = COALESCE(public.auth_metadata_last_name(v_metadata), last_name),
        phone = COALESCE(NULLIF(BTRIM(v_metadata ->> 'phone'), ''), phone),
        avatar_url = COALESCE(
            NULLIF(BTRIM(v_metadata ->> 'avatar_url'), ''),
            NULLIF(BTRIM(v_metadata ->> 'picture'), ''),
            avatar_url
        ),
        updated_at = NOW()
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;


-- 7. Recrear triggers correctos
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_created();

CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email, raw_user_meta_data ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_updated();


-- 8. Backfill de perfiles faltantes para auth.users ya existentes
INSERT INTO public.users (
    id,
    email,
    first_name,
    last_name,
    phone,
    avatar_url,
    is_active,
    is_super_admin,
    created_at,
    updated_at
)
SELECT
    au.id,
    au.email,
    public.auth_metadata_first_name(COALESCE(au.raw_user_meta_data, '{}'::jsonb)),
    public.auth_metadata_last_name(COALESCE(au.raw_user_meta_data, '{}'::jsonb)),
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

UPDATE public.users pu
SET
    first_name = COALESCE(pu.first_name, public.auth_metadata_first_name(COALESCE(au.raw_user_meta_data, '{}'::jsonb))),
    last_name = COALESCE(pu.last_name, public.auth_metadata_last_name(COALESCE(au.raw_user_meta_data, '{}'::jsonb))),
    phone = COALESCE(pu.phone, NULLIF(BTRIM(au.raw_user_meta_data ->> 'phone'), '')),
    avatar_url = COALESCE(
        pu.avatar_url,
        NULLIF(BTRIM(au.raw_user_meta_data ->> 'avatar_url'), ''),
        NULLIF(BTRIM(au.raw_user_meta_data ->> 'picture'), '')
    ),
    updated_at = NOW()
FROM auth.users au
WHERE pu.id = au.id;


-- 9. Verificacion final
SELECT
    'AUTH SIGNUP FIX READY' AS status,
    (SELECT COUNT(*) FROM auth.users) AS auth_users,
    (SELECT COUNT(*) FROM public.users) AS public_users;
