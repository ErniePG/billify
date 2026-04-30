# Billify

Billify es una aplicacion web de facturacion operativa, cobros, reportes y control multiempresa para Republica Dominicana.

## Descripcion

Billify permite a una empresa:

- Trabajar con varias empresas y una empresa activa global.
- Gestionar sucursales, miembros, roles y permisos configurables.
- Mantener catalogos de clientes y productos por sucursal.
- Crear facturas con impuestos, retenciones, terminos, PDF y verificacion publica.
- Registrar pagos, cuentas por cobrar, recordatorios y cobro online opcional con Stripe.
- Generar reportes de ventas, ingresos, clientes, productos e ITBIS.
- Configurar moneda base, monedas habilitadas, tipos de cambio, branding y plantillas de correo.
- Descargar respaldos JSON del tenant activo.

## Stack tecnologico

### Frontend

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

### Backend

- Flask 3
- Flask-CORS
- flask-restx
- SQLAlchemy
- Supabase / PostgREST
- ReportLab
- OpenPyXL
- Flask-Mail
- Pytest

### Servicios externos

- Supabase Auth
- Supabase Database
- Supabase Storage
- SMTP
- Stripe

## Estructura del proyecto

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
    requirements.txt
    run.py
  frontend/
    public/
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
    manual-tecnico.md
    manual-usuario.md
    REQUIREMENTS_STATUS.md
    DATABASE_SCHEMA.md
    sql/
```

## Inicio rapido

### Prerrequisitos

- Node.js 18+
- Python 3.11+
- Proyecto Supabase
- Variables de entorno configuradas para frontend y backend

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
python run.py
```

## Estado funcional

### Completos dentro del alcance actual

- RF-01 Registro de empresa
- RF-02 Gestion de sucursales
- RF-03 Gestion de usuarios y roles
- RF-04 Catalogo de clientes
- RF-05 Catalogo de productos y servicios
- RF-06 Gestion de impuestos y retenciones
- RF-08 Factura
- RF-09 Nota de credito y debito
- RF-10 Anulacion controlada
- RF-12 Validacion previa
- RF-13 Generacion PDF
- RF-14 Envio por correo al cliente
- RF-15 Pagos y metodos
- RF-16 Cuentas por cobrar
- RF-18 Reporte de ventas
- RF-19 Reporte de ITBIS e impuestos
- RF-20 Integracion con inventario opcional
- RF-21 Control de numeraciones y series operativas
- RF-22 Auditoria de eventos
- RF-23 Multi-moneda
- RF-24 Plantillas y personalizacion
- RF-25 Respaldo y exportacion de datos

### Fuera de alcance actual

- RF-07 Emision de comprobantes fiscales NCF
- RF-11 Envio a DGII o motor fiscal
- RF-17 Reporte 606/607 como cumplimiento fiscal oficial
- La parte fiscal avanzada de RF-21

## Validaciones del proyecto

- `frontend`: lint estructurado sin errores y build de produccion validado con Vite.
- `backend`: pruebas `pytest` pasando en `backend/tests/`.

## Documentacion util

- `docs/REQUIREMENTS_STATUS.md`
- `docs/manual-tecnico.md`
- `docs/manual-usuario.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/EMAIL_SETUP.md`
- `docs/GOOGLE_AUTH_SETUP.md`
- `docs/STRIPE_SETUP.md`

## Equipo

- Desarrollador principal: Ernesto Luis Pichardo German
- Proyecto academico - Instituto Politecnico Parroquial Santa Ana

## Contacto

- `Erniepichardog@gmail.com`
