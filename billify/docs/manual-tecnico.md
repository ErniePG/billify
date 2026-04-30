# Manual Tecnico - Billify

## 1. Informacion general

- Proyecto: Billify
- Tipo: aplicacion web de facturacion operativa, cobros y reportes
- Estado documentado: implementacion disponible con corte al 2026-04-28
- Audiencia: desarrolladores, soporte tecnico, QA y mantenimiento

## 2. Objetivo del documento

Este manual tecnico describe la arquitectura, organizacion del codigo, dependencias, configuracion, modelo de datos, modulos funcionales, flujos principales e integraciones actuales del proyecto Billify.

## 3. Alcance tecnico y funcional actual

El sistema hoy esta orientado a facturacion comercial y operativa, no a cumplimiento fiscal electronico completo.

### 3.1 Funcionalidad implementada o utilizable

- Multiempresa con empresa activa global.
- Gestion de sucursales.
- Membresias, roles y permisos configurables por empresa.
- Clientes.
- Productos y servicios por sucursal.
- Facturacion con pre-check, impuestos, retenciones, fechas de pago, politicas de vencimiento y ajustes.
- PDF y verificacion publica de facturas.
- Envio de facturas y recibos por email.
- Pagos manuales y pagos online opcionales con Stripe.
- Cuentas por cobrar y recordatorios.
- Reportes con exportacion, incluyendo ITBIS e impuestos.
- Moneda base, monedas habilitadas y tipos de cambio por empresa.
- Respaldo JSON del tenant activo.
- Preferencias de usuario y configuracion operativa por empresa.
- Auditoria de eventos operativos.

### 3.2 Funcionalidad fuera de alcance actual

Segun `docs/REQUIREMENTS_STATUS.md`, quedan fuera del alcance actual:

- RF-07 Emision de comprobantes fiscales NCF como bloque formal DGII.
- RF-11 Envio a DGII o motor fiscal.
- RF-17 Reporte 606/607 como cumplimiento fiscal oficial.
- La parte fiscal/NCF avanzada de RF-21.

## 4. Arquitectura general

Billify sigue una arquitectura web desacoplada:

- Frontend SPA en React + Vite.
- Backend API REST en Flask.
- Supabase como proveedor de autenticacion, base de datos y almacenamiento.
- SMTP para correos transaccionales.
- Stripe Checkout para cobro online opcional.

### 4.1 Capas principales

1. Presentacion: frontend React con rutas protegidas, store de sesion y consultas con React Query.
2. API: backend Flask con blueprints por modulo y middleware de autenticacion/permisos.
3. Servicios: capa de negocio para facturas, pagos, reportes, email, settings, auditoria e inventario.
4. Persistencia: acceso a Supabase/PostgREST mediante modelos ligeros orientados a tabla.

## 5. Stack tecnologico

### 5.1 Frontend

- React 18
- Vite 5
- React Router DOM 6
- Zustand
- TanStack React Query
- React Hook Form
- Zod
- Axios
- TailwindCSS
- Lucide React
- Recharts
- React Hot Toast
- Supabase JS

### 5.2 Backend

- Flask 3
- Flask-CORS
- Flask-Migrate
- Flask-SQLAlchemy
- Flask-Mail
- flask-restx
- SQLAlchemy
- psycopg2-binary
- python-decouple
- reportlab
- openpyxl
- celery
- redis

### 5.3 Servicios externos

- Supabase Auth
- Supabase Database
- Supabase Storage
- SMTP externo
- Stripe

## 6. Estructura del proyecto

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
    run.py
    requirements.txt
  frontend/
    src/
      api/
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
    sql/
  README.md
```

## 7. Frontend: organizacion y responsabilidades

### 7.1 Rutas principales

Rutas publicas:

- `/`
- `/login`
- `/register`
- `/forgot-password`
- `/reset-password`
- `/unauthorized`
- `/verificar/factura/:invoiceId/:verificationCode`

Rutas protegidas:

- `/app/dashboard`
- `/app/facturas`
- `/app/clientes`
- `/app/productos`
- `/app/empresas`
- `/app/pagos`
- `/app/reportes`
- `/app/configuracion`
- `/app/usuarios`

### 7.2 Layout y navegacion

`frontend/src/layouts/DashboardLayout.jsx` controla:

- Menu lateral.
- Empresa activa global.
- Visibilidad de modulos por permisos.
- Metadatos visuales de cada modulo.

### 7.3 Estado y sesion

`frontend/src/store/authStore.js` maneja:

- Inicializacion de sesion Supabase.
- Login por email/contrasena.
- Login con Google.
- Registro.
- Recuperacion y cambio de contrasena.
- Sincronizacion de token en `localStorage`.
- Resolucion de perfil desde Supabase y backend.

`frontend/src/store/companyScopeStore.js` y `useCompanyScope.js` manejan:

- Lista de empresas del usuario.
- Empresa activa.
- Permisos por rol.
- Onboarding cuando el usuario aun no tiene empresa.

### 7.4 Datos remotos

La carga de informacion usa dos capas:

- `useApi.js` para wrappers de endpoints.
- `useWorkspaceQueries.js` para cache, invalidacion y consultas por modulo.

### 7.5 Modulos de interfaz

- `pages/dashboard`: vision ejecutiva y quick actions.
- `pages/empresas`: CRUD operativo de empresas.
- `components/empresas`: modales de empresa, miembros y sucursales.
- `pages/clientes`: directorio comercial.
- `components/clientes/ClienteModal.jsx`: alta y edicion de clientes.
- `pages/productos`: catalogo por sucursal.
- `pages/facturas`: filtros, resumen y acciones de factura.
- `components/facturas/FacturaModal.jsx`: creacion, detalle y ajustes.
- `pages/pagos`: cuentas por cobrar y cobros.
- `components/pagos/PaymentModal.jsx`: registro de pagos.
- `pages/reportes`: resumen, historial y vista previa.
- `components/reportes/ReportModal.jsx`: generacion de reportes.
- `pages/configuracion`: preferencias personales y operativas.
- `pages/usuarios`: administracion de usuarios globales.
- `pages/facturas/InvoiceVerificationPage.jsx`: validacion publica y pago online.
## 8. Backend: organizacion y responsabilidades

### 8.1 Application factory

`backend/app/__init__.py` implementa:

- Creacion de la app Flask.
- Carga de configuracion.
- Inicializacion de extensiones.
- Configuracion CORS.
- Registro de blueprints.
- Endpoint `/health`.

### 8.2 Registro de rutas

`backend/app/routes/__init__.py` registra blueprints bajo el prefijo `/api`.

Modulos registrados:

- `auth_routes`
- `companies_routes`
- `branches_routes`
- `customers_routes`
- `products_routes`
- `users_routes`
- `invoices_routes`
- `payment_routes`
- `reports_routes`
- `settings_routes`
- `dashboard_routes`

### 8.3 Middleware

`backend/app/middleware/permissions_middleware.py` aplica:

- Validacion de token.
- Resolucion del usuario autenticado.
- Base para control de permisos por empresa.

### 8.4 Capa de modelos

Los modelos en `backend/app/models/` no son ORM completo tradicional. Funcionan como adaptadores hacia tablas de Supabase y encapsulan:

- Nombre de tabla.
- Campos permitidos.
- Filtros de lectura.
- Operaciones CRUD o utilitarias.

### 8.5 Capa de servicios

Servicios principales:

- `InvoiceService.py`: flujo principal de facturas.
- `InvoiceValidatorService.py`: validaciones y pre-check.
- `InvoiceCalculatorService.py`: calculo de montos.
- `invoice_pdf_service.py`: generacion de PDF.
- `PaymentService.py`: pagos, receivables, balance y recordatorios.
- `ReportService.py`: snapshots y exportaciones.
- `SettingsService.py`: preferencias y configuracion por empresa.
- `EmailService.py`: envio SMTP de facturas y recibos.
- `AuditService.py`: auditoria de eventos.
- `InventoryService.py`: soporte a stock.
- `stripe_gateway.py`: adaptador de integracion con Stripe.
- `stripe_payment_service.py`: Checkout y conciliacion Stripe.
- `branding_assets.py`: carga de branding para documentos.

## 9. Autenticacion y autorizacion

### 9.1 Autenticacion

Billify usa Supabase Auth como mecanismo principal.

El frontend realiza:

- `signInWithPassword`
- `signUp`
- `signInWithOAuth` con Google
- `resetPasswordForEmail`
- `updateUser` para cambio de contrasena

El backend no genera sesiones propias; expone endpoints auxiliares autenticados:

- `GET /api/auth/me`
- `PUT /api/auth/profile`
- `POST /api/auth/avatar`

### 9.2 Tokens

- El token de acceso se guarda en `localStorage`.
- El frontend lo adjunta a cada request a la API.
- El middleware del backend valida el token y resuelve `request.user`.

### 9.3 Autorizacion

Hay dos niveles:

1. Acceso global especial: `is_super_admin`.
2. Rol por empresa via tabla `company_users`.

Roles por empresa:

- owner
- admin
- contador
- cajero
- vendedor
- empleado

Reglas relevantes del frontend y backend:

- Dashboard: todos los roles de empresa.
- Facturas: owner, admin, contador, cajero, vendedor.
- Pagos: owner, admin, contador, cajero.
- Clientes: owner, admin, contador, cajero, vendedor.
- Productos: owner, admin, contador, cajero, vendedor.
- Reportes: owner, admin, contador.
- Empresas: owner y admin.
- Usuarios: solo super admin.

Permisos sensibles:

- `manage_settings`: owner y admin.
- `void_invoice`: owner y admin.
- `manage_credit_notes`: owner, admin y contador.
- `manage_products`: owner y admin.

La matriz base vive en codigo, pero puede sobreescribirse por empresa usando `company_settings.permission_overrides`. Esa configuracion se edita desde `Configuracion > Permisos`, y el backend la revalida antes de autorizar cada accion sensible.

## 10. Configuracion y variables de entorno

### 10.1 Frontend

Variables usadas:

- `VITE_API_URL`
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Notas:

- Si Supabase no esta configurado, `frontend/src/config/supabase.js` monta un cliente mock para evitar caidas totales de la UI.
- La autenticacion real requiere las variables de Supabase.

### 10.2 Backend

Variables principales detectadas en `backend/app/core/config.py`:

- `SECRET_KEY`
- `DATABASE_URL`
- `JWT_SECRET_KEY`
- `JWT_ACCESS_TOKEN_EXPIRES`
- `CORS_ORIGINS`
- `SUPABASE_URL`
- `SUPABASE_KEY`
- `MAIL_SERVER`
- `MAIL_PORT`
- `MAIL_USE_TLS`
- `MAIL_USERNAME`
- `MAIL_PASSWORD`
- `MAIL_DEFAULT_SENDER`
- `CELERY_BROKER_URL`
- `CELERY_RESULT_BACKEND`
- `UPLOAD_FOLDER`
- `DGII_API_URL`
- `DGII_API_KEY`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`

## 11. Instalacion y ejecucion local

### 11.1 Requisitos

- Node.js 18+
- Python 3.11+
- Proyecto Supabase
- Credenciales SMTP si se probaran correos
- Credenciales Stripe si se probara cobro online

### 11.2 Frontend

```bash
cd frontend
npm install
npm run dev
```

### 11.3 Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

### 11.4 Comandos utiles

Frontend:

- `npm run dev`
- `npm run build`
- `npm run preview`
- `npm run lint`
- `npm run format`

Backend:

- `python run.py`
- `python -m pytest`
- `black app/`

## 12. Mapa de endpoints

Todos los endpoints privados usan el prefijo `/api`.

### 12.1 Autenticacion

- `GET /auth/me`
- `PUT /auth/profile`
- `POST /auth/avatar`

### 12.2 Empresas

- `GET /companies`
- `GET /companies/:id`
- `POST /companies`
- `POST /companies/upload-logo`
- `PUT /companies/:id`
- `DELETE /companies/:id`
- `GET /companies/:id/members`
- `POST /companies/:id/members/invite`
- `PUT /companies/:id/members/:userId/role`
- `DELETE /companies/:id/members/:userId`

### 12.3 Sucursales

- `GET /branches`
- `GET /branches/:id`
- `POST /branches`
- `PUT /branches/:id`
- `DELETE /branches/:id`

### 12.4 Clientes

- `GET /customers`
- `POST /customers`
- `GET /customers/stats`
- `POST /customers/upload-avatar`
- `GET /customers/:id`
- `PUT /customers/:id`
- `DELETE /customers/:id`
### 12.5 Productos

- `GET /products`
- `GET /products/:id`
- `POST /products`
- `PUT /products/:id`
- `DELETE /products/:id`
- `POST /products/upload-image`
- `GET /categories`
- `GET /products/stats`

### 12.6 Dashboard

- `GET /dashboard/overview`

### 12.7 Facturas

- `GET /invoices`
- `GET /invoices/:id`
- `POST /invoices/precheck`
- `POST /invoices`
- `PUT /invoices/:id/void`
- `POST /invoices/:id/credit-notes`
- `POST /invoices/:id/debit-notes`
- `POST /invoices/:id/send-email`
- `GET /invoices/stats`
- `GET /invoices/:id/pdf`

### 12.8 Pagos

- `GET /payments`
- `GET /payments/:id`
- `POST /payments`
- `GET /payments/receivables`
- `POST /payments/receivables/:invoiceId/send-reminder`
- `GET /payments/stats`

### 12.9 Reportes

- `GET /reports/catalog`
- `GET /reports`
- `GET /reports/:id`
- `POST /reports/generate`
- `GET /reports/stats`
- `GET /reports/:id/download`

### 12.10 Configuracion

- `GET /settings/preferences`
- `PUT /settings/preferences`
- `GET /settings/company-backup`

### 12.11 Usuarios

- `GET /users`
- `GET /users/:id`
- `PUT /users/:id`
- `PUT /users/:id/role`
- `PUT /users/:id/toggle`
- `GET /roles`
- `GET /roles/:id/permissions`

### 12.12 Rutas publicas

- `GET /public/invoices/:invoiceId/verify/:verificationCode`
- `POST /public/invoices/:invoiceId/pay/:verificationCode`
- `GET /public/invoices/:invoiceId/pay/:verificationCode/status`
- `POST /public/payments/stripe/webhook`

## 13. Modelo de datos implementado

Las tablas y relaciones mas relevantes inferidas desde el codigo actual son:

### 13.1 Seguridad y membresias

- `users`
- `roles`
- `company_users`

`company_users` conecta usuarios con empresas y guarda:

- `company_id`
- `user_id`
- `company_role`
- `is_owner`

### 13.2 Empresas y configuracion

- `companies`
- `branches`
- `company_settings`

`companies` maneja:

- `rnc`
- `legal_name`
- `trade_name`
- `address`
- `phone`
- `email`
- `tax_regime`
- `logo_url`
- `is_active`

`branches` maneja:

- `company_id`
- `name`
- `code`
- `address`
- `phone`
- `email`
- `ncf_series`
- `warehouse`
- `is_main`
- `is_active`

`company_settings` maneja:

- `currency`
- `tax_rate`
- `payment_terms_days`
- `default_overdue_policy`
- `default_invoice_notes`
- `invoice_footer`
- `email_reply_to`
- `email_cc`
- `email_signature`
- `auto_send_invoice`
- `attach_pdf_to_email`
- `send_payment_receipt`
- `stripe_enabled`
- `stripe_collect_invoice_payments`
- `stripe_statement_descriptor`

### 13.3 Comercial

- `customers`
- `categories`
- `products`

`customers` incluye:

- `company_id`
- `id_type`
- `id_number`
- `customer_type`
- `name`
- `trade_name`
- `email`
- `phone`
- `celular`
- `address`
- `city`
- `province`
- `zip_code`
- `country`
- `has_tax`
- `credit_limit`
- `credit_days`
- `notes`
- `is_active`

`products` incluye:

- `company_id`
- `branch_id`
- `code`
- `name`
- `description`
- `category_id`
- `type`
- `price`
- `cost`
- `has_tax`
- `tax_rate`
- `unit_of_measure`
- `stock`
- `min_stock`
- `track_stock`
- `image_url`
- `additional_images`
- `is_active`
### 13.4 Facturacion

- `invoices`
- `invoice_items`
- `credit_notes`
- `invoice_audit`

`invoices` incluye:

- `company_id`
- `branch_id`
- `customer_id`
- `invoice_number`
- `issue_date`
- `due_date`
- `payment_terms_days`
- `overdue_policy`
- `discount_percent`
- `discount_amount`
- `tax_amount`
- `total`
- `notes`
- `terms`
- `status`
- `void_reason`
- `void_date`
- `voided_by`

`invoice_items` incluye al menos:

- `invoice_id`
- `product_id`
- `product_code`
- `product_name`
- `quantity`
- `unit_price`
- `discount_percent`
- `discount_amount`
- `tax_rate`
- `tax_amount`
- `subtotal`
- `total`
- `sort_order`

`credit_notes` cubre notas de credito y debito asociadas a la factura.

`invoice_audit` registra:

- accion
- descripcion
- datos previos
- datos nuevos
- ip
- user-agent
- fecha

### 13.5 Cobros y reportes

- `payments`
- `generated_reports`
- `user_preferences`

`payments` incluye:

- `company_id`
- `customer_id`
- `invoice_id`
- `amount`
- `payment_method`
- `payment_source`
- `payment_reference`
- `external_reference`
- `external_session_id`
- `payment_date`
- `status`
- `notes`
- `provider_payload`

`generated_reports` incluye:

- `company_id`
- `report_type`
- `report_name`
- `format`
- `period_start`
- `period_end`
- `filters`
- `summary`
- `payload`
- `row_count`
- `status`
- `file_name`
- `file_url`
- `generated_by`

`user_preferences` incluye:

- `theme`
- `density`
- `language`
- `date_format`
- `sidebar_collapsed`
- `reduce_motion`
- `show_dashboard_totals`
- `email_notifications`
- `invoice_notifications`
- `payment_notifications`
- `report_notifications`
- `marketing_notifications`

## 14. Flujos de negocio principales

### 14.1 Onboarding de empresa

1. Usuario se autentica.
2. `useCompanyScope` carga empresas asociadas.
3. Si no hay empresas, se fuerza onboarding hacia `/app/empresas`.
4. El usuario crea empresa y queda asociado como owner.
5. Se selecciona empresa activa para desbloquear el resto del panel.

### 14.2 Creacion de factura

1. El frontend carga catalogos de clientes, productos y sucursales.
2. El usuario selecciona sucursal y agrega items.
3. El frontend arma payload y ejecuta `POST /api/invoices/precheck`.
4. El backend valida reglas de negocio, calcula fechas y devuelve advertencias.
5. Si el pre-check es valido, se ejecuta `POST /api/invoices`.
6. El backend persiste factura e items.
7. Se registra auditoria.
8. Si aplica, se intenta envio automatico por correo.

### 14.3 Registro de pago

1. El usuario elige factura pendiente.
2. `PaymentModal` valida monto y metodo.
3. Se ejecuta `POST /api/payments`.
4. `PaymentService` valida, registra pago y recalcula balance.
5. Se actualiza estado de la factura.
6. Se registra auditoria.
7. Si la empresa lo tiene activo, se intenta enviar recibo por email.

### 14.4 Verificacion publica y cobro online

1. El PDF o correo expone un enlace publico de verificacion.
2. El cliente entra a `/verificar/factura/:invoiceId/:verificationCode`.
3. El frontend consulta `/api/public/invoices/:id/verify/:code`.
4. Si Stripe esta habilitado, aparece `Pagar en linea`.
5. El backend crea Checkout Session.
6. Stripe devuelve al frontend.
7. La conciliacion ocurre por webhook y/o verificacion de estado de sesion.
8. El pago se registra en `payments` con `payment_method = stripe`.

### 14.5 Generacion de reportes

1. El usuario elige tipo, formato y filtros.
2. Se ejecuta `POST /api/reports/generate`.
3. `ReportService` arma snapshot y resumen.
4. Si existen tablas de persistencia, se guarda historial.
5. El frontend puede descargar el archivo y mostrar vista previa.

## 15. Reportes y formatos

Tipos soportados en frontend y backend:

- `ventas`
- `ingresos`
- `clientes`
- `productos`
- `itbis`
- `607`

Formatos soportados:

- `pdf`
- `excel`
- `csv`
- `txt`
El modulo usa:

- Snapshot de datos
- Resumen numerico
- Historial por empresa
- Exportacion via ReportLab, CSV y Excel

## 16. Configuracion y persistencia gradual

El modulo de configuracion esta pensado para degradar de forma controlada.

Comportamiento:

- Si `user_preferences` existe, persiste preferencias en backend.
- Si no existe, el frontend sigue usando almacenamiento local.
- Si `company_settings` existe, persiste configuracion por empresa.
- Si no existe, usa defaults + `localStorage`.

Esto se refleja en `meta.user_persisted` y `meta.company_persisted`.

## 17. Integraciones

### 17.1 Supabase

Usos actuales:

- Auth
- PostgREST / tablas
- Storage para avatares, logos e imagenes

Buckets referenciados:

- `avatars`
- `productos`
- `empresas`
- `avatares-clientes`

### 17.2 Email

`EmailService.py` envia:

- Facturas
- Recibos de pago
- Recordatorios

Documentacion relacionada:

- `docs/EMAIL_SETUP.md`

### 17.3 Google Auth

La autenticacion social se monta sobre Supabase OAuth.

Documentacion relacionada:

- `docs/GOOGLE_AUTH_SETUP.md`
- `docs/sql/add_google_auth_profile_sync.sql`
- `docs/sql/fix_auth_signup_trigger.sql`

### 17.4 Stripe

`stripe_payment_service.py` implementa:

- Evaluacion de elegibilidad de cobro online
- Creacion de Checkout Session
- Consulta de estado
- Aplicacion de pago confirmado
- Soporte por webhook

Documentacion relacionada:

- `docs/STRIPE_SETUP.md`
- `docs/sql/add_stripe_invoice_payments.sql`

## 18. Scripts SQL relevantes

El directorio `docs/sql/` contiene scripts clave para instalar o completar funciones:

- `bd.sql`
- `create_payments_table.sql`
- `create_reports_and_settings_tables.sql`
- `add_company_email_templates.sql`
- `add_customer_avatar_and_company_logo.sql`
- `add_google_auth_profile_sync.sql`
- `add_invoice_terms_and_email_workflow.sql`
- `add_products_branch_scope.sql`
- `add_stripe_invoice_payments.sql`
- `add_tax_currency_permissions_inventory_controls.sql`
- `fix_auth_signup_trigger.sql`

Uso sugerido:

- `create_reports_and_settings_tables.sql` para persistencia de reportes y settings.
- `add_company_email_templates.sql` para plantillas y metadata operativa de correo.
- `add_products_branch_scope.sql` para aislamiento por sucursal.
- `add_invoice_terms_and_email_workflow.sql` para terminos y automatizacion de correo.
- `add_tax_currency_permissions_inventory_controls.sql` para retenciones, exenciones, multi-moneda, permisos por empresa e inventario reforzado.
- `add_stripe_invoice_payments.sql` para cobro online.

## 19. Calidad, pruebas y mantenimiento

### 19.1 Frontend

Herramientas disponibles:

- ESLint
- Prettier
- Build de Vite

### 19.2 Backend

Herramientas disponibles:

- Pytest
- Black

Existe un directorio `backend/tests/`, por lo que la base ya contempla pruebas automatizadas para terminos de factura, verificacion publica y pagos Stripe.

### 19.3 Mantenimiento recomendado

- Mantener sincronizados los scripts SQL con el estado del codigo.
- Revisar permisos al agregar nuevos modulos.
- Verificar que nuevos campos de tablas se reflejen en frontend, backend y reportes.
- No romper la logica de empresa activa global.
- Probar el flujo publico cuando se cambie QR, verificacion o Stripe.

## 20. Riesgos y limitaciones actuales

- Parte de la persistencia sigue dependiendo de que ciertos SQL hayan sido ejecutados en Supabase.
- El proyecto mezcla codigo historico con migraciones de nombres de columnas, por lo que conviene validar cada cambio contra la base real.
- El alcance fiscal DGII no esta activo; no debe documentarse ni presentarse como implementacion formal cerrada.
- El modulo `Usuarios` opera a nivel global y debe tratarse con cuidado por su impacto transversal.

## 21. Recomendaciones tecnicas siguientes

1. Consolidar la documentacion de esquema final en torno a la base real de Supabase y no solo al esquema historico.
2. Aumentar cobertura de pruebas para pagos, reportes, configuracion y flujos multi-moneda.
3. Seguir reduciendo codigo historico duplicado para que la capa de servicios sea la unica fuente de verdad.
4. Mantener sincronizados frontend, backend y SQL cada vez que se agreguen campos operativos nuevos.
5. Si se retoma la parte fiscal, tratar DGII/NCF como un bloque nuevo y separado.

## 22. Referencias internas

Archivos y documentos utiles del proyecto:

- `README.md`
- `docs/REQUIREMENTS_STATUS.md`
- `docs/PROJECT_STRUCTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/EMAIL_SETUP.md`
- `docs/GOOGLE_AUTH_SETUP.md`
- `docs/STRIPE_SETUP.md`

## 23. Cierre

Billify ya no es solo una base CRUD: hoy opera como una plataforma multiempresa con contexto global, permisos por rol, facturacion verificable, cobro registrado, reportes descargables y configuracion operativa por empresa. El mantenimiento correcto del proyecto depende de respetar esa arquitectura: empresa activa, validacion en backend, persistencia en Supabase e integraciones opcionales bien aisladas.
