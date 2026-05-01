# Billify

## Nombre del Proyecto

**Billify**

## Descripcion del Proyecto

Billify es una aplicacion web de facturacion operativa, cobros, reportes y administracion multiempresa orientada al contexto comercial de Republica Dominicana. El sistema permite gestionar empresas, sucursales, clientes, productos, facturas, pagos, cuentas por cobrar, reportes e integraciones auxiliares como correo y cobro online.

Su arquitectura esta dividida en un frontend SPA en React y un backend API REST en Flask, apoyados por Supabase para autenticacion, base de datos y almacenamiento.

## Tecnologias Utilizadas

### Frontend

- React 18
- Vite 5
- React Router DOM 6
- Zustand
- TanStack React Query
- React Hook Form
- Zod
- Axios / Fetch API
- Tailwind CSS
- Lucide React
- Recharts
- React Hot Toast
- Supabase JS

### Backend

- Flask 3
- Flask-CORS
- Flask-RESTful
- flask-restx
- SQLAlchemy
- Flask-SQLAlchemy
- Flask-Migrate
- psycopg2-binary
- Flask-Mail
- ReportLab
- OpenPyXL
- Celery
- Redis
- Pytest

### Servicios externos

- Supabase Auth
- Supabase Database
- Supabase Storage
- SMTP
- Stripe Checkout

## Caracteristicas del Sistema

- Multiempresa con empresa activa global por usuario.
- Gestion de sucursales por empresa.
- Gestion de miembros, roles y permisos.
- Registro y administracion de clientes.
- Registro y administracion de productos y servicios.
- Emision de facturas con impuestos, retenciones y terminos.
- Generacion de PDF de factura.
- Verificacion publica de facturas.
- Envio de facturas por correo.
- Registro de pagos manuales.
- Cobro online opcional mediante Stripe.
- Cuentas por cobrar con seguimiento.
- Notas de credito y debito.
- Auditoria de eventos relevantes.
- Reportes comerciales e impositivos.
- Preferencias de usuario y configuracion operativa por empresa.

## Requisitos del Sistema

Para ejecutar Billify localmente se recomienda contar con:

- Node.js 18 o superior
- npm 9 o superior
- Python 3.11 o superior
- Git
- Un proyecto de Supabase configurado
- Acceso a internet para Supabase, Stripe y SMTP
- Navegador moderno como Chrome, Edge o Firefox

## Instalacion del Proyecto

### Clone de repositorio de GitHub

```bash
git clone <URL_DEL_REPOSITORIO>
cd billify
```

Si ya tienes el repositorio en local, solo entra a la carpeta raiz del proyecto.

## Configuracion

Billify requiere variables de entorno separadas para frontend y backend.

### Backend

Crear o completar el archivo `backend/.env` con una estructura similar a esta:

```env
FLASK_APP=run.py
FLASK_ENV=development
SECRET_KEY=tu_clave_local
DEBUG=True

DATABASE_URL=postgresql://usuario:password@host:5432/postgres

SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_KEY=tu_service_role_key

JWT_SECRET_KEY=tu_jwt_secret

CORS_ORIGINS=http://localhost:3000,http://localhost:5173

MAIL_SERVER=smtp.gmail.com
MAIL_PORT=465
MAIL_USE_TLS=False
MAIL_USE_SSL=True
MAIL_USERNAME=tu_correo@gmail.com
MAIL_PASSWORD=tu_app_password
MAIL_DEFAULT_SENDER=tu_correo@gmail.com
EMAIL_FROM_NAME=Billify

STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx

SUPER_ADMIN_EMAIL=correo_super_admin@dominio.com
```

### Frontend

Crear `frontend/.env` o `frontend/.env.local` con valores como estos:

```env
VITE_API_URL=http://127.0.0.1:5000/api
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_anon_key
```

## Paso de ejecucion del proyecto paso a paso

### 1. Instalar dependencias del frontend

```bash
cd frontend
npm install
```

### 2. Instalar dependencias del backend

```bash
cd ../backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

### 3. Preparar la base de datos

Ejecuta en Supabase los scripts SQL necesarios del directorio `docs/sql/`.

Recomendados para un entorno funcional:

- `docs/sql/bd.sql`
- `docs/sql/add_stripe_invoice_payments.sql`
- `docs/sql/fix_credit_notes_reason_constraint.sql`

### 4. Levantar el backend

Desde la carpeta `backend`:

```bash
venv\Scripts\activate
python run.py
```

El backend quedara disponible normalmente en:

```text
http://127.0.0.1:5000
```

### 5. Levantar el frontend

Desde la carpeta `frontend`:

```bash
npm run dev
```

El frontend quedara disponible normalmente en:

```text
http://127.0.0.1:5173
```

### 6. Probar la aplicacion

1. Abre el frontend en el navegador.
2. Inicia sesion o registra un usuario.
3. Crea una empresa si el usuario aun no tiene una.
4. Registra sucursales, clientes y productos.
5. Emite una factura.
6. Prueba pagos, reportes y verificacion publica.

## Estructura del Proyecto

```text
billify/
  backend/
    app/
      core/
      middleware/
      models/
      routes/
      services/
      utils/
    migrations/
    tests/
    requirements.txt
    run.py
  frontend/
    public/
    src/
      components/
      config/
      hooks/
      layouts/
      pages/
      routes/
      services/
      store/
      utils/
    package.json
  docs/
    DATABASE_SCHEMA.md
    EMAIL_SETUP.md
    GOOGLE_AUTH_SETUP.md
    PROJECT_STRUCTURE.md
    REQUIREMENTS_STATUS.md
    STRIPE_SETUP.md
    manual-tecnico.md
    manual-usuario.md
    sql/
  README.md
```

### Resumen por carpetas

- `backend/app/routes/`: endpoints de la API REST.
- `backend/app/services/`: logica de negocio.
- `backend/app/models/`: acceso a entidades y tablas.
- `backend/app/middleware/`: autenticacion, autorizacion y permisos.
- `backend/tests/`: pruebas automatizadas.
- `frontend/src/pages/`: pantallas principales del sistema.
- `frontend/src/components/`: componentes reutilizables.
- `frontend/src/hooks/`: hooks para consumo de API y estado.
- `frontend/src/services/`: servicios de acceso a endpoints.
- `docs/`: documentacion funcional, tecnica y SQL.

## Uso del Sistema

El flujo habitual de uso en Billify es el siguiente:

1. Registrar o autenticar un usuario.
2. Crear o seleccionar una empresa activa.
3. Configurar sucursales y miembros.
4. Registrar clientes.
5. Registrar productos o servicios.
6. Emitir facturas.
7. Enviar facturas por correo si aplica.
8. Registrar pagos.
9. Consultar cuentas por cobrar.
10. Generar reportes.
11. Verificar facturas desde el portal publico.

## Credenciales relevantes

Esta seccion documenta referencias importantes de acceso y configuracion. No incluye secretos reales.

- Correo de super administrador por defecto en backend:
  - `erniepichardog@gmail.com`
- Variables requeridas para autenticacion:
  - `SUPABASE_URL`
  - `SUPABASE_KEY`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
- Variable del backend API:
  - `VITE_API_URL`
- Variables para correo:
  - `MAIL_SERVER`
  - `MAIL_PORT`
  - `MAIL_USERNAME`
  - `MAIL_PASSWORD`
  - `MAIL_DEFAULT_SENDER`
- Variables para Stripe:
  - `STRIPE_SECRET_KEY`
  - `STRIPE_WEBHOOK_SECRET`

Si deseas documentar usuarios de prueba para la entrega, agrega aqui el correo del usuario demo y su rol, pero evita publicar contrasenas reales en un repositorio publico.

## API utilizada y su implementacion paso a paso

### APIs y servicios usados

- Supabase Auth
- Supabase Database
- Supabase Storage
- Stripe Checkout
- SMTP para envio de correos

### Implementacion paso a paso

#### 1. Supabase Auth

Billify usa Supabase Auth para registro, login, recuperacion de contrasena y sesion.

Pasos generales:

1. Crear un proyecto en Supabase.
2. Obtener `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` para frontend.
3. Obtener `SUPABASE_URL` y `SUPABASE_KEY` para backend.
4. Configurar esas variables en los archivos `.env`.
5. Usar el frontend para iniciar sesion, registrar usuarios y recuperar contrasena.

#### 2. Supabase Database

La persistencia principal se realiza en PostgreSQL administrado por Supabase.

Pasos generales:

1. Crear la base del proyecto en Supabase.
2. Abrir el SQL Editor.
3. Ejecutar los scripts de `docs/sql/`.
4. Verificar que existan tablas como `companies`, `branches`, `customers`, `products`, `invoices`, `payments` y `credit_notes`.
5. Levantar el backend para consumir esas tablas mediante PostgREST y clientes Supabase.

#### 3. Supabase Storage

Se usa para archivos como logos y avatares.

Pasos generales:

1. Crear los buckets requeridos en Supabase.
2. Verificar la configuracion de permisos en Storage.
3. Subir logos o avatares desde la interfaz de Billify.

#### 4. SMTP

Se usa para envio de facturas y recibos por correo.

Pasos generales:

1. Configurar las variables `MAIL_*` en `backend/.env`.
2. Activar las opciones de correo desde configuracion de la empresa.
3. Registrar clientes con correo valido.
4. Emitir o reenviar facturas desde el modulo correspondiente.

#### 5. Stripe Checkout

Se usa para cobro online opcional desde la pagina publica de verificacion.

Pasos generales:

1. Crear una cuenta de Stripe.
2. Obtener `STRIPE_SECRET_KEY`.
3. Crear un webhook y obtener `STRIPE_WEBHOOK_SECRET`.
4. Ejecutar `docs/sql/add_stripe_invoice_payments.sql`.
5. Configurar Stripe dentro de `Configuracion > Facturacion`.
6. Probar el pago desde una factura pendiente en el portal publico.

## Endpoints principales del backend

Ejemplos de rutas relevantes:

- `GET /api/auth/me`
- `GET /api/companies`
- `GET /api/branches`
- `GET /api/customers`
- `GET /api/products`
- `GET /api/invoices`
- `POST /api/invoices`
- `PUT /api/invoices/:id/void`
- `POST /api/invoices/:id/credit-notes`
- `POST /api/invoices/:id/debit-notes`
- `POST /api/invoices/:id/send-email`
- `GET /api/payments`
- `POST /api/payments`
- `GET /api/reports`
- `GET /api/public/invoices/:invoiceId/verify`
- `POST /api/public/payments/stripe/create-checkout-session`
- `POST /api/public/payments/stripe/webhook`

## Validacion y pruebas recomendadas

### Frontend

```bash
cd frontend
npm run build
```

### Backend

```bash
cd backend
venv\Scripts\activate
python -m pytest
```

## Documentacion complementaria

- `docs/manual-tecnico.md`
- `docs/manual-usuario.md`
- `docs/REQUIREMENTS_STATUS.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/STRIPE_SETUP.md`
- `docs/EMAIL_SETUP.md`
- `docs/GOOGLE_AUTH_SETUP.md`
- `docs/PROJECT_STRUCTURE.md`

## Autor del desarrollado y autor administrador de proyecto

- Autor del desarrollo: **Ernesto Luis Pichardo German**
- Autor / administrador del proyecto: **Rijo**

## Contacto

- Correo de referencia del desarrollo: `Erniepichardog@gmail.com`
