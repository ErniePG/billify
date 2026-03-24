# 🗄️ Esquema de Base de Datos - Billify

## Estructura General

La base de datos está diseñada siguiendo las mejores prácticas de normalización y considerando todos los requisitos funcionales del sistema de facturación electrónica.

## Tablas Principales

### 1. **users** (Usuarios)
Sistema de autenticación y autorización.

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(120) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    phone VARCHAR(20),
    role VARCHAR(20) DEFAULT 'user', -- admin, contador, cajero, user
    is_active BOOLEAN DEFAULT true,
    is_verified BOOLEAN DEFAULT false,
    empresa_id INTEGER REFERENCES empresas(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);
```

**Requisitos:** RF-03 (Gestión de usuarios y roles)

---

### 2. **empresas** (Empresas/Tenants)
Multi-tenant: cada empresa tiene su propio espacio.

```sql
CREATE TABLE empresas (
    id SERIAL PRIMARY KEY,
    rnc VARCHAR(11) UNIQUE NOT NULL,
    razon_social VARCHAR(255) NOT NULL,
    nombre_comercial VARCHAR(255),
    direccion TEXT,
    telefono VARCHAR(20),
    email VARCHAR(120),
    regimen_fiscal VARCHAR(50), -- simplificado, normal, etc.
    logo_url VARCHAR(500),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-01 (Registro de empresa)

---

### 3. **sucursales** (Sucursales)
Múltiples ubicaciones de negocio por empresa.

```sql
CREATE TABLE sucursales (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    codigo VARCHAR(20) UNIQUE NOT NULL,
    nombre VARCHAR(200) NOT NULL,
    direccion TEXT,
    telefono VARCHAR(20),
    email VARCHAR(120),
    serie_ncf VARCHAR(10), -- Serie asignada por DGII
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-02 (Gestión de sucursales)

---

### 4. **clientes** (Clientes)

```sql
CREATE TABLE clientes (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    tipo_identificacion VARCHAR(20) NOT NULL, -- RNC, Cedula, Pasaporte
    identificacion VARCHAR(20) UNIQUE NOT NULL,
    tipo_cliente VARCHAR(30) DEFAULT 'consumidor_final', -- consumidor_final, credito_fiscal
    razon_social VARCHAR(255),
    nombre VARCHAR(200),
    apellido VARCHAR(200),
    direccion TEXT,
    telefono VARCHAR(20),
    email VARCHAR(120),
    limite_credito DECIMAL(15, 2) DEFAULT 0,
    descuento_default DECIMAL(5, 2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-04 (Catálogo de clientes)

---

### 5. **productos** (Productos y Servicios)

```sql
CREATE TABLE productos (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    codigo VARCHAR(50) UNIQUE NOT NULL,
    nombre VARCHAR(255) NOT NULL,
    descripcion TEXT,
    tipo VARCHAR(20) DEFAULT 'producto', -- producto, servicio
    unidad_medida VARCHAR(20) DEFAULT 'unidad', -- unidad, caja, kg, etc.
    precio_unitario DECIMAL(15, 2) NOT NULL,
    costo DECIMAL(15, 2) DEFAULT 0,
    itbis_tasa DECIMAL(5, 2) DEFAULT 18.00, -- 18% ITBIS
    aplica_itbis BOOLEAN DEFAULT true,
    control_stock BOOLEAN DEFAULT false,
    stock_actual INTEGER DEFAULT 0,
    stock_minimo INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-05 (Catálogo de productos/servicios)

---

### 6. **impuestos** (Configuración de Impuestos)

```sql
CREATE TABLE impuestos (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    nombre VARCHAR(100) NOT NULL,
    tipo VARCHAR(50) NOT NULL, -- ITBIS, ISR, retencion
    tasa DECIMAL(5, 2) NOT NULL,
    descripcion TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-06 (Gestión de impuestos y retenciones)

---

### 7. **secuencias_ncf** (Control de Secuencias NCF)

```sql
CREATE TABLE secuencias_ncf (
    id SERIAL PRIMARY KEY,
    sucursal_id INTEGER NOT NULL REFERENCES sucursales(id) ON DELETE CASCADE,
    tipo_ncf VARCHAR(3) NOT NULL, -- B01, B02, B14, B15, etc.
    serie VARCHAR(10) NOT NULL,
    secuencia_desde INTEGER NOT NULL,
    secuencia_hasta INTEGER NOT NULL,
    secuencia_actual INTEGER NOT NULL,
    fecha_vencimiento DATE,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(sucursal_id, tipo_ncf, serie)
);
```

**Requisitos:** RF-07, RF-21 (Emisión de NCF y control de numeraciones)

---

### 8. **facturas** (Facturas/Comprobantes Fiscales)

```sql
CREATE TABLE facturas (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    sucursal_id INTEGER NOT NULL REFERENCES sucursales(id),
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    tipo_ncf VARCHAR(3) NOT NULL,
    ncf VARCHAR(20) UNIQUE NOT NULL,
    fecha_emision DATE NOT NULL,
    fecha_vencimiento DATE,
    
    -- Montos
    subtotal DECIMAL(15, 2) NOT NULL,
    descuento DECIMAL(15, 2) DEFAULT 0,
    itbis DECIMAL(15, 2) DEFAULT 0,
    total DECIMAL(15, 2) NOT NULL,
    
    -- Estado
    estado VARCHAR(20) DEFAULT 'emitida', -- emitida, pagada, anulada, pendiente
    
    -- Pago
    forma_pago VARCHAR(30), -- efectivo, tarjeta, transferencia, cheque, credito
    
    -- DGII
    enviado_dgii BOOLEAN DEFAULT false,
    fecha_envio_dgii TIMESTAMP,
    estado_dgii VARCHAR(30), -- aceptado, rechazado, pendiente
    acuse_dgii TEXT,
    
    -- Archivos
    pdf_url VARCHAR(500),
    xml_url VARCHAR(500),
    
    -- Auditoría
    usuario_id INTEGER REFERENCES users(id),
    notas TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-08, RF-11 (Factura electrónica y envío a DGII)

---

### 9. **factura_detalles** (Líneas de Factura)

```sql
CREATE TABLE factura_detalles (
    id SERIAL PRIMARY KEY,
    factura_id INTEGER NOT NULL REFERENCES facturas(id) ON DELETE CASCADE,
    producto_id INTEGER REFERENCES productos(id),
    descripcion VARCHAR(255) NOT NULL,
    cantidad DECIMAL(10, 2) NOT NULL,
    precio_unitario DECIMAL(15, 2) NOT NULL,
    descuento DECIMAL(15, 2) DEFAULT 0,
    itbis_tasa DECIMAL(5, 2) DEFAULT 0,
    itbis_monto DECIMAL(15, 2) DEFAULT 0,
    total DECIMAL(15, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-08 (Factura electrónica - líneas de detalle)

---

### 10. **notas_credito** (Notas de Crédito/Débito)

```sql
CREATE TABLE notas_credito (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    factura_referencia_id INTEGER REFERENCES facturas(id),
    tipo VARCHAR(20) NOT NULL, -- credito, debito
    ncf VARCHAR(20) UNIQUE NOT NULL,
    motivo TEXT NOT NULL,
    fecha_emision DATE NOT NULL,
    monto DECIMAL(15, 2) NOT NULL,
    itbis DECIMAL(15, 2) DEFAULT 0,
    estado VARCHAR(20) DEFAULT 'emitida',
    usuario_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-09 (Nota de crédito/débito)

---

### 11. **pagos** (Registro de Pagos)

```sql
CREATE TABLE pagos (
    id SERIAL PRIMARY KEY,
    factura_id INTEGER NOT NULL REFERENCES facturas(id) ON DELETE CASCADE,
    fecha_pago DATE NOT NULL,
    monto DECIMAL(15, 2) NOT NULL,
    metodo_pago VARCHAR(30) NOT NULL, -- efectivo, tarjeta, transferencia
    referencia VARCHAR(100),
    notas TEXT,
    usuario_id INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-15 (Pagos y métodos)

---

### 12. **cuentas_cobrar** (Cuentas por Cobrar)

```sql
CREATE TABLE cuentas_cobrar (
    id SERIAL PRIMARY KEY,
    factura_id INTEGER NOT NULL REFERENCES facturas(id) ON DELETE CASCADE,
    cliente_id INTEGER NOT NULL REFERENCES clientes(id),
    monto_original DECIMAL(15, 2) NOT NULL,
    monto_pendiente DECIMAL(15, 2) NOT NULL,
    fecha_vencimiento DATE,
    dias_vencido INTEGER DEFAULT 0,
    estado VARCHAR(20) DEFAULT 'pendiente', -- pendiente, vencida, pagada
    notas_internas TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-16 (Cuentas por cobrar)

---

### 13. **auditoria** (Registro de Auditoría)

```sql
CREATE TABLE auditoria (
    id SERIAL PRIMARY KEY,
    tabla VARCHAR(100) NOT NULL,
    registro_id INTEGER,
    accion VARCHAR(50) NOT NULL, -- CREATE, UPDATE, DELETE, LOGIN, SEND, etc.
    usuario_id INTEGER REFERENCES users(id),
    datos_anteriores JSONB,
    datos_nuevos JSONB,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Requisitos:** RF-10, RF-22 (Anulación controlada y auditoría de eventos)

---

### 14. **configuracion_empresa** (Configuraciones)

```sql
CREATE TABLE configuracion_empresa (
    id SERIAL PRIMARY KEY,
    empresa_id INTEGER NOT NULL REFERENCES empresas(id) ON DELETE CASCADE,
    clave VARCHAR(100) NOT NULL,
    valor TEXT,
    tipo VARCHAR(20) DEFAULT 'string', -- string, number, boolean, json
    descripcion TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(empresa_id, clave)
);
```

**Requisitos:** RF-24 (Plantillas y personalización)

---

## Índices Recomendados

```sql
-- Índices de búsqueda frecuente
CREATE INDEX idx_facturas_empresa ON facturas(empresa_id);
CREATE INDEX idx_facturas_sucursal ON facturas(sucursal_id);
CREATE INDEX idx_facturas_cliente ON facturas(cliente_id);
CREATE INDEX idx_facturas_fecha ON facturas(fecha_emision);
CREATE INDEX idx_facturas_ncf ON facturas(ncf);
CREATE INDEX idx_facturas_estado ON facturas(estado);

CREATE INDEX idx_clientes_empresa ON clientes(empresa_id);
CREATE INDEX idx_clientes_identificacion ON clientes(identificacion);

CREATE INDEX idx_productos_empresa ON productos(empresa_id);
CREATE INDEX idx_productos_codigo ON productos(codigo);

CREATE INDEX idx_auditoria_tabla_registro ON auditoria(tabla, registro_id);
CREATE INDEX idx_auditoria_usuario ON auditoria(usuario_id);
CREATE INDEX idx_auditoria_fecha ON auditoria(created_at);
```

## Próximos Pasos

1. Crear todos los modelos SQLAlchemy correspondientes
2. Configurar Alembic para migraciones
3. Crear seeders para datos de prueba
4. Implementar las relaciones entre modelos
5. Agregar validaciones a nivel de aplicación

---

**Nota:** Este esquema será iterativo y se ajustará según los requisitos específicos durante el desarrollo.
