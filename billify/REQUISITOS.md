# 🚀 Guía de Inicio Rápido - Billify

## Configuración Inicial

### 1. Configurar Supabase

1. Ve a [supabase.com](https://supabase.com) y crea una cuenta
2. Crea un nuevo proyecto
3. En Settings → API, copia:
   - Project URL
   - Project API keys (anon/public)
   - Service Role Key (para el backend)

### 2. Configurar el Frontend

```bash
cd frontend

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env

# Editar .env y agregar tus credenciales de Supabase
nano .env

# Iniciar servidor de desarrollo
npm run dev
```

El frontend estará disponible en: http://localhost:3000

### 3. Configurar el Backend

```bash
cd backend

# Crear entorno virtual
python -m venv venv

# Activar entorno virtual
# En Windows:
venv\Scripts\activate
# En macOS/Linux:
source venv/bin/activate

# Instalar dependencias
pip install -r requirements.txt

# Configurar variables de entorno
cp .env.example .env

# Editar .env y agregar tus credenciales
nano .env

# Inicializar base de datos
flask db init
flask db migrate -m "Initial migration"
flask db upgrade

# Iniciar servidor
python run.py
```

El backend estará disponible en: http://localhost:5000

### 4. Verificar que todo funciona

1. Abre http://localhost:3000 en tu navegador
2. Deberías ver la página de login de Billify
3. El backend debe responder en http://localhost:5000/health

## Próximos Pasos

### Fase 1: Base de Datos (Semana 1)
- [ ] Diseñar esquema completo de base de datos
- [ ] Crear todos los modelos SQLAlchemy
- [ ] Ejecutar migraciones
- [ ] Seed de datos de prueba

### Fase 2: Autenticación (Semana 1-2)
- [ ] Completar registro de usuarios
- [ ] Implementar reset de contraseña
- [ ] Sistema de roles y permisos
- [ ] Guards en el frontend

### Fase 3: Módulos Core (Semanas 2-4)
- [ ] CRUD Empresas
- [ ] CRUD Sucursales
- [ ] CRUD Clientes
- [ ] CRUD Productos/Servicios
- [ ] Gestión de impuestos

### Fase 4: Facturación (Semanas 4-6)
- [ ] Generación de NCF
- [ ] Emisión de facturas
- [ ] Notas de crédito/débito
- [ ] Validaciones fiscales
- [ ] Anulación controlada

### Fase 5: Integraciones (Semanas 7-8)
- [ ] Generación de PDF
- [ ] Envío de emails
- [ ] Integración DGII (si aplica)

### Fase 6: Reportes (Semanas 8-9)
- [ ] Reporte 606/607
- [ ] Reporte de ventas
- [ ] Reporte de impuestos
- [ ] Dashboard con gráficas

### Fase 7: Pulido (Semanas 10-11)
- [ ] UI/UX refinamiento
- [ ] Testing completo
- [ ] Manual de usuario
- [ ] Manual técnico
- [ ] Documentación completa

## Comandos Útiles

### Frontend
```bash
npm run dev          # Servidor de desarrollo
npm run build        # Build para producción
npm run preview      # Preview del build
npm run lint         # Linter
npm run format       # Formatear código
```

### Backend
```bash
flask run                              # Iniciar servidor
flask db migrate -m "description"      # Crear migración
flask db upgrade                       # Aplicar migraciones
flask db downgrade                     # Revertir migración
python -m pytest                       # Ejecutar tests
black app/                             # Formatear código
```

## Troubleshooting

### Error: No se puede conectar a Supabase
- Verifica que las URLs y keys estén correctas en .env
- Asegúrate de que el proyecto de Supabase esté activo

### Error: Database connection failed
- Verifica la DATABASE_URL en backend/.env
- Asegúrate de que PostgreSQL esté corriendo

### Error: CORS
- Verifica que CORS_ORIGINS en backend/.env incluya tu frontend URL
- En desarrollo debe incluir http://localhost:3000

## Recursos

- [Documentación de React](https://react.dev)
- [Documentación de Flask](https://flask.palletsprojects.com)
- [Documentación de Supabase](https://supabase.com/docs)
- [Normas DGII](https://dgii.gov.do)

---

**¡Listo para comenzar el desarrollo! 🎉**
