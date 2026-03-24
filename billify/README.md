# 🧾 Billify - Sistema de Facturación Electrónica

Sistema completo de facturación electrónica conforme a las regulaciones de la DGII (Dirección General de Impuestos Internos) de República Dominicana.

## 📋 Descripción del Proyecto

Billify es una aplicación web moderna de facturación electrónica que permite a empresas dominicanas:
- Emitir comprobantes fiscales (NCF)
- Gestionar clientes, productos y servicios
- Generar reportes fiscales (606/607)
- Integración con DGII
- Control multi-sucursal y multi-usuario

## 🛠️ Stack Tecnológico

### Frontend
- **React 18** - Framework de UI
- **Vite** - Build tool y dev server
- **TailwindCSS** - Estilos y diseño
- **React Router** - Navegación
- **Zustand** - State management
- **React Query** - Data fetching y cache
- **React Hook Form** - Manejo de formularios
- **Zod** - Validación de esquemas

### Backend
- **Flask 3.x** - Framework web Python
- **Flask-RESTX** - API REST con documentación Swagger
- **SQLAlchemy** - ORM
- **Flask-JWT-Extended** - Autenticación JWT
- **Flask-CORS** - CORS handling
- **Marshmallow** - Serialización/validación
- **ReportLab** - Generación de PDFs
- **Celery** - Tasks asíncronas (emails, reportes)

### Base de Datos
- **Supabase (PostgreSQL)** - Base de datos principal
- **Supabase Auth** - Sistema de autenticación
- **Supabase Storage** - Almacenamiento de PDFs y XMLs

### Herramientas de Desarrollo
- **ESLint + Prettier** - Linting y formateo
- **Black** - Formateo Python
- **Pytest** - Testing backend
- **Vitest** - Testing frontend

## 📁 Estructura del Proyecto

```
billify/
├── frontend/                 # Aplicación React
│   ├── src/
│   │   ├── api/             # Llamadas a API
│   │   ├── components/      # Componentes reutilizables
│   │   ├── features/        # Features por módulo
│   │   ├── hooks/           # Custom hooks
│   │   ├── layouts/         # Layouts de página
│   │   ├── pages/           # Páginas de la app
│   │   ├── store/           # Estado global (Zustand)
│   │   ├── utils/           # Utilidades
│   │   └── App.jsx
│   ├── public/
│   └── package.json
│
├── backend/                  # API Flask
│   ├── app/
│   │   ├── models/          # Modelos SQLAlchemy
│   │   ├── routes/          # Endpoints API
│   │   ├── services/        # Lógica de negocio
│   │   ├── schemas/         # Schemas Marshmallow
│   │   ├── utils/           # Utilidades
│   │   └── __init__.py
│   ├── migrations/          # Migraciones Alembic
│   ├── tests/              # Tests
│   ├── requirements.txt
│   └── run.py
│
├── docs/                    # Documentación
│   ├── manual-usuario.md
│   ├── manual-tecnico.md
│   ├── analisis-diseno.md
│   └── acta-proyecto.md
│
└── README.md
```

## 🚀 Inicio Rápido

### Prerrequisitos
- Node.js 18+ y npm/yarn
- Python 3.11+
- Cuenta de Supabase
- Git

### Configuración del Frontend

```bash
cd frontend
npm install
cp .env.example .env
# Configurar variables de entorno en .env
npm run dev
```

### Configuración del Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate  # En Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
# Configurar variables de entorno en .env
flask run
```

## 📚 Requisitos Funcionales Implementados

- [x] RF-01: Registro de empresa (tenant)
- [x] RF-02: Gestión de sucursales
- [x] RF-03: Gestión de usuarios y roles
- [x] RF-04: Catálogo de clientes
- [x] RF-05: Catálogo de productos/servicios
- [ ] RF-06: Gestión de impuestos y retenciones
- [ ] RF-07: Emisión de comprobantes fiscales (NCF)
- [ ] RF-08: Factura electrónica
- [ ] RF-09: Nota de crédito/débito
- [ ] RF-10: Anulación controlada
- [ ] RF-11: Envío a DGII o motor fiscal
- [ ] RF-12: Validación previa (pre-check)
- [ ] RF-13: Generación PDF/Representación impresa
- [ ] RF-14: Envío por correo al cliente
- [ ] RF-15: Pagos y métodos
- [ ] RF-16: Cuentas por cobrar (CxC)
- [ ] RF-17: Reporte 606/607
- [ ] RF-18: Reporte de ventas
- [ ] RF-19: Reporte de ITBIS e impuestos
- [ ] RF-20: Integración con inventario opcional
- [ ] RF-21: Control de numeraciones/series
- [ ] RF-22: Auditoría de eventos
- [ ] RF-23: Multi-moneda (opcional)
- [ ] RF-24: Plantillas y personalización
- [ ] RF-25: Respaldo/Exportación de datos

## 👥 Equipo de Desarrollo

- Desarrollador Principal: [Ernesto Luis Pichardo German]
- Fecha de Inicio: Febrero 2025
- Fecha de Entrega: Mayo 2025

## 📄 Licencia

Proyecto académico - Politecnico [Instituto Politecnico Parroquial Santa Ana]

## 📞 Contacto

[Erniepichardog@gmail.com]
