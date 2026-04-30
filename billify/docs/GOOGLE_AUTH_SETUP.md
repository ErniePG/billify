# Google Login en Billify

Billify ya usa **Supabase Auth**, así que el inicio de sesión con Google se monta sobre ese flujo. No hace falta crear otra tabla ni cambiar el backend de sesiones.

## Qué quedó listo en el código

- Botón de **Continuar con Google** en login y registro.
- Redirección automática al volver desde Google OAuth.
- Mapeo de `first_name`, `last_name` y `avatar_url` cuando el usuario entra con Google.
- Script SQL para sincronizar correctamente los perfiles existentes y futuros:
  - `docs/sql/add_google_auth_profile_sync.sql`
  - `docs/sql/fix_auth_signup_trigger.sql`

## Lo que tú sí tienes que configurar

La "API key" que necesitas aquí en realidad son estas 2 credenciales de OAuth:

- **Google Client ID**
- **Google Client Secret**

## Dónde sacarlas en Google Cloud

1. Entra a [Google Cloud Console](https://console.cloud.google.com/).
2. Crea o selecciona un proyecto.
3. Ve a **APIs & Services > OAuth consent screen**.
4. Configura la pantalla de consentimiento:
   - App name: `Billify`
   - User support email: tu correo
   - Audience: `External`
   - Añade tu correo como test user si Google todavía la deja en modo testing.
5. Luego ve a **APIs & Services > Credentials**.
6. Haz clic en **Create Credentials > OAuth client ID**.
7. Elige **Web application**.
8. En **Authorized JavaScript origins** agrega al menos:
   - `http://localhost:3000`
   - tu dominio real de frontend cuando lo publiques
9. En **Authorized redirect URIs** agrega:
   - `https://dxhsvppzafspnvzghvrp.supabase.co/auth/v1/callback`
10. Guarda y copia el **Client ID** y el **Client Secret**.

## Dónde pegarlas en Supabase

1. Entra a tu proyecto de Supabase.
2. Ve a **Authentication > Providers > Google**.
3. Activa el proveedor Google.
4. Pega ahí:
   - `Client ID`
   - `Client Secret`
5. Guarda.

## Configuración extra en Supabase

Ve a **Authentication > URL Configuration** y revisa esto:

- **Site URL**:
  - `http://localhost:3000`
- **Redirect URLs**:
  - `http://localhost:3000/login`
  - tu URL de producción con `/login`

## SQL que debes ejecutar

Si tu base ya estaba funcionando con email/password, ejecuta este script en el SQL Editor de Supabase:

```sql
-- docs/sql/add_google_auth_profile_sync.sql
```

Si estás configurando auth desde cero o quieres rehacer el trigger completo, puedes usar:

```sql
-- docs/sql/fix_auth_signup_trigger.sql
```

## ¿Tengo que cambiar variables `.env`?

No agregué variables nuevas para Google en la app.

Billify sigue usando:

- `frontend/.env`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_API_URL`
- `backend/.env`
  - `SUPABASE_URL`
  - `SUPABASE_KEY`

O sea: el código ya quedó preparado. La parte manual es activar Google en Supabase con tu **Client ID** y **Client Secret**.

## Nota importante sobre usuarios existentes

Si ya tenías usuarios registrados solo con correo/contraseña y quieres que entren también con Google usando el mismo correo, conviene probarlo primero con una cuenta de prueba. Dependiendo de la configuración de identidades en Supabase, puede requerir una estrategia adicional de linking.
