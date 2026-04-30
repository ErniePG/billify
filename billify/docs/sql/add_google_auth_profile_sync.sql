-- ============================================================
-- BILLIFY - GOOGLE AUTH PROFILE SYNC
-- Actualiza los triggers de Supabase Auth para mapear correctamente
-- first_name, last_name y avatar_url cuando el usuario entra con Google.
-- Ejecutar en Supabase SQL Editor.
-- ============================================================

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_created();

CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email, raw_user_meta_data ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_updated();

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

SELECT
    'GOOGLE AUTH PROFILE SYNC READY' AS status,
    (SELECT COUNT(*) FROM auth.users) AS auth_users,
    (SELECT COUNT(*) FROM public.users) AS public_users;
