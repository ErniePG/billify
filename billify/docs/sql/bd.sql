-- ============================================================
-- BILLIFY - MIGRACIÓN SEGURA: ESPAÑOL → INGLÉS
-- Versión: 2.0 (Corregida basada en esquema real)
-- INSTRUCCIONES: Ejecutar en Supabase SQL Editor
-- ¡HACER BACKUP ANTES DE EJECUTAR!
-- ============================================================

-- ============================================================
-- PASO 0: VERIFICAR ESTADO ACTUAL (Ejecutar primero, solo leer)
-- ============================================================
-- Descomenta y corre esto primero para ver qué tablas tienes:
/*
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
*/


-- ============================================================
-- PASO 1: DESHABILITAR TRIGGERS TEMPORALMENTE
-- (Evita errores de referencia circular durante la migración)
-- ============================================================

-- Deshabilitar triggers de sucursales para evitar conflictos
ALTER TABLE sucursales DISABLE TRIGGER ALL;
ALTER TABLE empresas DISABLE TRIGGER ALL;
ALTER TABLE empresa_usuarios DISABLE TRIGGER ALL;


-- ============================================================
-- PASO 2: RENOMBRAR TABLAS
-- ============================================================

-- empresas → companies
ALTER TABLE IF EXISTS empresas RENAME TO companies;

-- empresa_usuarios → company_users
ALTER TABLE IF EXISTS empresa_usuarios RENAME TO company_users;

-- sucursales → branches
ALTER TABLE IF EXISTS sucursales RENAME TO branches;

-- clientes → customers
ALTER TABLE IF EXISTS clientes RENAME TO customers;

-- productos → products
ALTER TABLE IF EXISTS productos RENAME TO products;

-- categorias → categories
ALTER TABLE IF EXISTS categorias RENAME TO categories;

-- facturas → invoices
ALTER TABLE IF EXISTS facturas RENAME TO invoices;

-- facturas_items → invoice_items
ALTER TABLE IF EXISTS facturas_items RENAME TO invoice_items;

-- secuencias_facturas → invoice_sequences
ALTER TABLE IF EXISTS secuencias_facturas RENAME TO invoice_sequences;

-- notas_credito → credit_notes
ALTER TABLE IF EXISTS notas_credito RENAME TO credit_notes;

-- auditoria_facturas → invoice_audit
ALTER TABLE IF EXISTS auditoria_facturas RENAME TO invoice_audit;

-- pagos → payments
ALTER TABLE IF EXISTS pagos RENAME TO payments;

-- reportes_generados → generated_reports
ALTER TABLE IF EXISTS reportes_generados RENAME TO generated_reports;

-- permisos → permissions
ALTER TABLE IF EXISTS permisos RENAME TO permissions;

-- rol_permisos → role_permissions
ALTER TABLE IF EXISTS rol_permisos RENAME TO role_permissions;


-- ============================================================
-- PASO 3: RENOMBRAR COLUMNAS - COMPANIES (empresas)
-- ============================================================

ALTER TABLE companies RENAME COLUMN razon_social TO legal_name;
ALTER TABLE companies RENAME COLUMN nombre_comercial TO trade_name;
ALTER TABLE companies RENAME COLUMN direccion TO address;
ALTER TABLE companies RENAME COLUMN telefono TO phone;
ALTER TABLE companies RENAME COLUMN regimen_fiscal TO tax_regime;


-- ============================================================
-- PASO 4: RENOMBRAR COLUMNAS - COMPANY_USERS (empresa_usuarios)
-- ============================================================

ALTER TABLE company_users RENAME COLUMN empresa_id TO company_id;
ALTER TABLE company_users RENAME COLUMN rol_empresa TO company_role;
ALTER TABLE company_users RENAME COLUMN fecha_asignacion TO assigned_at;


-- ============================================================
-- PASO 5: RENOMBRAR COLUMNAS - BRANCHES (sucursales)
-- ============================================================

ALTER TABLE branches RENAME COLUMN empresa_id TO company_id;
ALTER TABLE branches RENAME COLUMN nombre TO name;
ALTER TABLE branches RENAME COLUMN codigo TO code;
ALTER TABLE branches RENAME COLUMN direccion TO address;
ALTER TABLE branches RENAME COLUMN telefono TO phone;
ALTER TABLE branches RENAME COLUMN serie_ncf TO ncf_series;
ALTER TABLE branches RENAME COLUMN almacen TO warehouse;
ALTER TABLE branches RENAME COLUMN is_principal TO is_main;


-- ============================================================
-- PASO 6: RENOMBRAR COLUMNAS - CUSTOMERS (clientes)
-- ============================================================

ALTER TABLE customers RENAME COLUMN empresa_id TO company_id;
ALTER TABLE customers RENAME COLUMN tipo_identificacion TO id_type;
ALTER TABLE customers RENAME COLUMN identificacion TO id_number;
ALTER TABLE customers RENAME COLUMN nombre TO name;
ALTER TABLE customers RENAME COLUMN tipo_cliente TO customer_type;
ALTER TABLE customers RENAME COLUMN direccion TO address;
ALTER TABLE customers RENAME COLUMN telefono TO phone;
ALTER TABLE customers RENAME COLUMN limite_credito TO credit_limit;
ALTER TABLE customers RENAME COLUMN balance_pendiente TO outstanding_balance;
ALTER TABLE customers RENAME COLUMN notas TO notes;


-- ============================================================
-- PASO 7: RENOMBRAR COLUMNAS - PRODUCTS (productos)
-- ============================================================

ALTER TABLE products RENAME COLUMN empresa_id TO company_id;
ALTER TABLE products RENAME COLUMN codigo TO code;
ALTER TABLE products RENAME COLUMN nombre TO name;
ALTER TABLE products RENAME COLUMN descripcion TO description;
ALTER TABLE products RENAME COLUMN categoria_id TO category_id;
ALTER TABLE products RENAME COLUMN tipo TO type;
ALTER TABLE products RENAME COLUMN precio TO price;
ALTER TABLE products RENAME COLUMN costo TO cost;
ALTER TABLE products RENAME COLUMN itbis TO has_tax;
ALTER TABLE products RENAME COLUMN tasa_itbis TO tax_rate;
ALTER TABLE products RENAME COLUMN unidad_medida TO unit_of_measure;
ALTER TABLE products RENAME COLUMN stock_minimo TO min_stock;
ALTER TABLE products RENAME COLUMN controla_stock TO track_stock;
ALTER TABLE products RENAME COLUMN imagen_url TO image_url;
ALTER TABLE products RENAME COLUMN imagenes_adicionales TO additional_images;


-- ============================================================
-- PASO 8: RENOMBRAR COLUMNAS - CATEGORIES (categorias)
-- ============================================================

ALTER TABLE categories RENAME COLUMN nombre TO name;
ALTER TABLE categories RENAME COLUMN descripcion TO description;


-- ============================================================
-- PASO 9: RENOMBRAR COLUMNAS - INVOICES (facturas)
-- ============================================================

ALTER TABLE invoices RENAME COLUMN empresa_id TO company_id;
ALTER TABLE invoices RENAME COLUMN sucursal_id TO branch_id;
ALTER TABLE invoices RENAME COLUMN cliente_id TO customer_id;
ALTER TABLE invoices RENAME COLUMN numero_factura TO invoice_number;
ALTER TABLE invoices RENAME COLUMN fecha_emision TO issue_date;
ALTER TABLE invoices RENAME COLUMN fecha_vencimiento TO due_date;
ALTER TABLE invoices RENAME COLUMN descuento_porcentaje TO discount_percent;
ALTER TABLE invoices RENAME COLUMN descuento_monto TO discount_amount;
ALTER TABLE invoices RENAME COLUMN itbis TO tax_amount;
ALTER TABLE invoices RENAME COLUMN notas TO notes;
ALTER TABLE invoices RENAME COLUMN terminos_condiciones TO terms;
ALTER TABLE invoices RENAME COLUMN estado TO status;
ALTER TABLE invoices RENAME COLUMN motivo_anulacion TO void_reason;
ALTER TABLE invoices RENAME COLUMN fecha_anulacion TO void_date;
ALTER TABLE invoices RENAME COLUMN anulada_por TO voided_by;


-- ============================================================
-- PASO 10: RENOMBRAR COLUMNAS - INVOICE_ITEMS (facturas_items)
-- ============================================================

ALTER TABLE invoice_items RENAME COLUMN factura_id TO invoice_id;
ALTER TABLE invoice_items RENAME COLUMN producto_id TO product_id;
ALTER TABLE invoice_items RENAME COLUMN codigo_producto TO product_code;
ALTER TABLE invoice_items RENAME COLUMN nombre_producto TO product_name;
ALTER TABLE invoice_items RENAME COLUMN descripcion TO description;
ALTER TABLE invoice_items RENAME COLUMN cantidad TO quantity;
ALTER TABLE invoice_items RENAME COLUMN unidad_medida TO unit_of_measure;
ALTER TABLE invoice_items RENAME COLUMN precio_unitario TO unit_price;
ALTER TABLE invoice_items RENAME COLUMN descuento_porcentaje TO discount_percent;
ALTER TABLE invoice_items RENAME COLUMN descuento_monto TO discount_amount;
ALTER TABLE invoice_items RENAME COLUMN aplica_itbis TO has_tax;
ALTER TABLE invoice_items RENAME COLUMN tasa_itbis TO tax_rate;
ALTER TABLE invoice_items RENAME COLUMN itbis TO tax_amount;
ALTER TABLE invoice_items RENAME COLUMN orden TO sort_order;


-- ============================================================
-- PASO 11: RENOMBRAR COLUMNAS - INVOICE_SEQUENCES (secuencias_facturas)
-- ============================================================

ALTER TABLE invoice_sequences RENAME COLUMN sucursal_id TO branch_id;
ALTER TABLE invoice_sequences RENAME COLUMN prefijo TO prefix;
ALTER TABLE invoice_sequences RENAME COLUMN numero_actual TO current_number;
ALTER TABLE invoice_sequences RENAME COLUMN numero_inicial TO start_number;
ALTER TABLE invoice_sequences RENAME COLUMN numero_final TO end_number;
ALTER TABLE invoice_sequences RENAME COLUMN fecha_inicio TO start_date;
ALTER TABLE invoice_sequences RENAME COLUMN fecha_vencimiento TO expiry_date;


-- ============================================================
-- PASO 12: RENOMBRAR COLUMNAS - CREDIT_NOTES (notas_credito)
-- ============================================================

ALTER TABLE credit_notes RENAME COLUMN empresa_id TO company_id;
ALTER TABLE credit_notes RENAME COLUMN factura_id TO invoice_id;
ALTER TABLE credit_notes RENAME COLUMN numero_nota TO note_number;
ALTER TABLE credit_notes RENAME COLUMN monto TO amount;
ALTER TABLE credit_notes RENAME COLUMN motivo TO reason;
ALTER TABLE credit_notes RENAME COLUMN descripcion TO description;


-- ============================================================
-- PASO 13: RENOMBRAR COLUMNAS - INVOICE_AUDIT (auditoria_facturas)
-- ============================================================

ALTER TABLE invoice_audit RENAME COLUMN factura_id TO invoice_id;
ALTER TABLE invoice_audit RENAME COLUMN accion TO action;
ALTER TABLE invoice_audit RENAME COLUMN descripcion TO description;
ALTER TABLE invoice_audit RENAME COLUMN datos_anteriores TO previous_data;
ALTER TABLE invoice_audit RENAME COLUMN datos_nuevos TO new_data;
ALTER TABLE invoice_audit RENAME COLUMN ip_address TO ip_address; -- ya está en inglés
ALTER TABLE invoice_audit RENAME COLUMN user_agent TO user_agent;   -- ya está en inglés


-- ============================================================
-- PASO 14: RENOMBRAR COLUMNAS - PAYMENTS (pagos)
-- ============================================================

ALTER TABLE payments RENAME COLUMN empresa_id TO company_id;
ALTER TABLE payments RENAME COLUMN cliente_id TO customer_id;
ALTER TABLE payments RENAME COLUMN factura_id TO invoice_id;
ALTER TABLE payments RENAME COLUMN monto TO amount;
ALTER TABLE payments RENAME COLUMN metodo_pago TO payment_method;
ALTER TABLE payments RENAME COLUMN referencia_pago TO payment_reference;
ALTER TABLE payments RENAME COLUMN fecha_pago TO payment_date;
ALTER TABLE payments RENAME COLUMN estado TO status;
ALTER TABLE payments RENAME COLUMN notas TO notes;


-- ============================================================
-- PASO 15: RENOMBRAR COLUMNAS - GENERATED_REPORTS (reportes_generados)
-- ============================================================

ALTER TABLE generated_reports RENAME COLUMN empresa_id TO company_id;
ALTER TABLE generated_reports RENAME COLUMN tipo_reporte TO report_type;
ALTER TABLE generated_reports RENAME COLUMN periodo_inicio TO period_start;
ALTER TABLE generated_reports RENAME COLUMN periodo_fin TO period_end;
ALTER TABLE generated_reports RENAME COLUMN formato TO format;
ALTER TABLE generated_reports RENAME COLUMN archivo_url TO file_url;
ALTER TABLE generated_reports RENAME COLUMN generado_por TO generated_by;


-- ============================================================
-- PASO 16: RENOMBRAR COLUMNAS - USERS
-- ============================================================

ALTER TABLE users RENAME COLUMN empresa_id TO company_id;


-- ============================================================
-- PASO 17: RENOMBRAR COLUMNAS - PERMISSIONS (permisos)
-- ============================================================

ALTER TABLE permissions RENAME COLUMN modulo TO module;
ALTER TABLE permissions RENAME COLUMN accion TO action;
ALTER TABLE permissions RENAME COLUMN nombre TO name;
ALTER TABLE permissions RENAME COLUMN descripcion TO description;


-- ============================================================
-- PASO 18: RENOMBRAR COLUMNAS - ROLE_PERMISSIONS (rol_permisos)
-- ============================================================

ALTER TABLE role_permissions RENAME COLUMN rol_id TO role_id;
ALTER TABLE role_permissions RENAME COLUMN permiso_id TO permission_id;


-- ============================================================
-- PASO 19: RENOMBRAR COLUMNAS - ROLES
-- ============================================================

ALTER TABLE roles RENAME COLUMN nombre TO name;
ALTER TABLE roles RENAME COLUMN descripcion TO description;


-- ============================================================
-- PASO 20: ACTUALIZAR FOREIGN KEY CONSTRAINTS
-- ============================================================

-- company_users → companies
ALTER TABLE company_users 
    DROP CONSTRAINT IF EXISTS empresa_usuarios_empresa_id_fkey;
ALTER TABLE company_users 
    ADD CONSTRAINT company_users_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

-- branches → companies
ALTER TABLE branches 
    DROP CONSTRAINT IF EXISTS sucursales_empresa_id_fkey;
ALTER TABLE branches 
    ADD CONSTRAINT branches_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

-- customers → companies
ALTER TABLE customers 
    DROP CONSTRAINT IF EXISTS clientes_empresa_id_fkey;
ALTER TABLE customers 
    ADD CONSTRAINT customers_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

-- products → companies
ALTER TABLE products 
    DROP CONSTRAINT IF EXISTS productos_empresa_id_fkey;
ALTER TABLE products 
    ADD CONSTRAINT products_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

-- products → categories
ALTER TABLE products 
    DROP CONSTRAINT IF EXISTS productos_categoria_id_fkey;
ALTER TABLE products 
    ADD CONSTRAINT products_category_id_fkey 
    FOREIGN KEY (category_id) REFERENCES categories(id);

-- invoices → companies, branches, customers
ALTER TABLE invoices 
    DROP CONSTRAINT IF EXISTS facturas_empresa_id_fkey;
ALTER TABLE invoices 
    ADD CONSTRAINT invoices_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;

ALTER TABLE invoices 
    DROP CONSTRAINT IF EXISTS facturas_sucursal_id_fkey;
ALTER TABLE invoices 
    ADD CONSTRAINT invoices_branch_id_fkey 
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE RESTRICT;

ALTER TABLE invoices 
    DROP CONSTRAINT IF EXISTS facturas_cliente_id_fkey;
ALTER TABLE invoices 
    ADD CONSTRAINT invoices_customer_id_fkey 
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT;

-- invoice_items → invoices, products
ALTER TABLE invoice_items 
    DROP CONSTRAINT IF EXISTS facturas_items_factura_id_fkey;
ALTER TABLE invoice_items 
    ADD CONSTRAINT invoice_items_invoice_id_fkey 
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE;

ALTER TABLE invoice_items 
    DROP CONSTRAINT IF EXISTS facturas_items_producto_id_fkey;
ALTER TABLE invoice_items 
    ADD CONSTRAINT invoice_items_product_id_fkey 
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT;

-- invoice_sequences → branches
ALTER TABLE invoice_sequences 
    DROP CONSTRAINT IF EXISTS secuencias_facturas_sucursal_id_fkey;
ALTER TABLE invoice_sequences 
    ADD CONSTRAINT invoice_sequences_branch_id_fkey 
    FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE;

-- credit_notes → companies, invoices
ALTER TABLE credit_notes 
    DROP CONSTRAINT IF EXISTS notas_credito_empresa_id_fkey;
ALTER TABLE credit_notes 
    ADD CONSTRAINT credit_notes_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE RESTRICT;

ALTER TABLE credit_notes 
    DROP CONSTRAINT IF EXISTS notas_credito_factura_id_fkey;
ALTER TABLE credit_notes 
    ADD CONSTRAINT credit_notes_invoice_id_fkey 
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT;

-- invoice_audit → invoices
ALTER TABLE invoice_audit 
    DROP CONSTRAINT IF EXISTS auditoria_facturas_factura_id_fkey;
ALTER TABLE invoice_audit 
    ADD CONSTRAINT invoice_audit_invoice_id_fkey 
    FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE;

-- payments → companies, customers, invoices
ALTER TABLE payments 
    DROP CONSTRAINT IF EXISTS pagos_empresa_id_fkey;
ALTER TABLE payments 
    ADD CONSTRAINT payments_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

ALTER TABLE payments 
    DROP CONSTRAINT IF EXISTS pagos_cliente_id_fkey;
ALTER TABLE payments 
    ADD CONSTRAINT payments_customer_id_fkey 
    FOREIGN KEY (customer_id) REFERENCES customers(id);

ALTER TABLE payments 
    DROP CONSTRAINT IF EXISTS pagos_factura_id_fkey;
ALTER TABLE payments 
    ADD CONSTRAINT payments_invoice_id_fkey 
    FOREIGN KEY (invoice_id) REFERENCES invoices(id);

-- generated_reports → companies
ALTER TABLE generated_reports 
    DROP CONSTRAINT IF EXISTS reportes_generados_empresa_id_fkey;
ALTER TABLE generated_reports 
    ADD CONSTRAINT generated_reports_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE;

-- users → companies
ALTER TABLE users 
    DROP CONSTRAINT IF EXISTS users_empresa_id_fkey;
ALTER TABLE users 
    ADD CONSTRAINT users_company_id_fkey 
    FOREIGN KEY (company_id) REFERENCES companies(id);

-- role_permissions → roles, permissions
ALTER TABLE role_permissions 
    DROP CONSTRAINT IF EXISTS rol_permisos_rol_id_fkey;
ALTER TABLE role_permissions 
    ADD CONSTRAINT role_permissions_role_id_fkey 
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE;

ALTER TABLE role_permissions 
    DROP CONSTRAINT IF EXISTS rol_permisos_permiso_id_fkey;
ALTER TABLE role_permissions 
    ADD CONSTRAINT role_permissions_permission_id_fkey 
    FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE;


-- ============================================================
-- PASO 21: RECREAR UNIQUE CONSTRAINTS RENOMBRADOS
-- ============================================================

-- company_users unique
ALTER TABLE company_users 
    DROP CONSTRAINT IF EXISTS empresa_usuarios_empresa_id_user_id_key;
ALTER TABLE company_users 
    ADD CONSTRAINT company_users_unique UNIQUE(company_id, user_id);

-- branches unique code per company
ALTER TABLE branches
    DROP CONSTRAINT IF EXISTS unique_codigo_empresa;
ALTER TABLE branches
    ADD CONSTRAINT branches_unique_code_company UNIQUE(code, company_id);

ALTER TABLE branches
    DROP CONSTRAINT IF EXISTS unique_serie_empresa;
ALTER TABLE branches
    ADD CONSTRAINT branches_unique_ncf_company UNIQUE(ncf_series, company_id);

-- customers unique id per company
ALTER TABLE customers
    DROP CONSTRAINT IF EXISTS clientes_empresa_id_identificacion_key;
ALTER TABLE customers
    ADD CONSTRAINT customers_unique_id_company UNIQUE(id_number, company_id);

-- products unique code per company
ALTER TABLE products
    DROP CONSTRAINT IF EXISTS productos_empresa_id_codigo_key;
ALTER TABLE products
    ADD CONSTRAINT products_unique_code_company UNIQUE(company_id, code);

-- invoices unique number per company
ALTER TABLE invoices
    DROP CONSTRAINT IF EXISTS unique_numero_factura;
ALTER TABLE invoices
    ADD CONSTRAINT invoices_unique_number UNIQUE(invoice_number, company_id);

-- invoice_sequences unique prefix per branch
ALTER TABLE invoice_sequences
    DROP CONSTRAINT IF EXISTS unique_prefijo_sucursal;
ALTER TABLE invoice_sequences
    ADD CONSTRAINT invoice_sequences_unique_prefix UNIQUE(prefix, branch_id);

-- credit_notes unique number per company
ALTER TABLE credit_notes
    DROP CONSTRAINT IF EXISTS unique_numero_nota;
ALTER TABLE credit_notes
    ADD CONSTRAINT credit_notes_unique_number UNIQUE(note_number, company_id);

ALTER TABLE credit_notes
    ALTER COLUMN reason TYPE TEXT;
ALTER TABLE credit_notes
    DROP CONSTRAINT IF EXISTS check_motivo_valido;
ALTER TABLE credit_notes
    ADD CONSTRAINT check_motivo_valido
    CHECK (
        reason IN (
            'Devolución parcial',
            'Devolucion parcial',
            'Descuento aplicado',
            'Corrección de facturación',
            'Correccion de facturacion',
            'Bonificación comercial',
            'Bonificacion comercial',
            'Cargo extra',
            'Interés por mora',
            'Interes por mora',
            'Diferencia de precio',
            'Ajuste de factura',
            'Bono comercial'
        )
    );

-- permissions unique module+action
ALTER TABLE permissions
    DROP CONSTRAINT IF EXISTS permisos_modulo_accion_key;
ALTER TABLE permissions
    ADD CONSTRAINT permissions_unique_module_action UNIQUE(module, action);

-- role_permissions unique role+permission
ALTER TABLE role_permissions
    DROP CONSTRAINT IF EXISTS rol_permisos_rol_id_permiso_id_key;
ALTER TABLE role_permissions
    ADD CONSTRAINT role_permissions_unique UNIQUE(role_id, permission_id);

-- roles unique name
ALTER TABLE roles
    DROP CONSTRAINT IF EXISTS roles_nombre_key;
ALTER TABLE roles
    ADD CONSTRAINT roles_unique_name UNIQUE(name);


-- ============================================================
-- PASO 22: RECREAR ÍNDICES
-- ============================================================

-- companies
DROP INDEX IF EXISTS idx_empresas_rnc;
CREATE INDEX IF NOT EXISTS idx_companies_rnc ON companies(rnc);
DROP INDEX IF EXISTS idx_empresas_is_active;
CREATE INDEX IF NOT EXISTS idx_companies_active ON companies(is_active);

-- company_users
DROP INDEX IF EXISTS idx_empresa_usuarios_empresa;
CREATE INDEX IF NOT EXISTS idx_company_users_company ON company_users(company_id);
DROP INDEX IF EXISTS idx_empresa_usuarios_user;
CREATE INDEX IF NOT EXISTS idx_company_users_user ON company_users(user_id);

-- branches
DROP INDEX IF EXISTS idx_sucursales_empresa_id;
CREATE INDEX IF NOT EXISTS idx_branches_company ON branches(company_id);
DROP INDEX IF EXISTS idx_sucursales_is_active;
CREATE INDEX IF NOT EXISTS idx_branches_active ON branches(is_active);

-- customers
DROP INDEX IF EXISTS idx_clientes_empresa;
CREATE INDEX IF NOT EXISTS idx_customers_company ON customers(company_id);
DROP INDEX IF EXISTS idx_clientes_identificacion;
CREATE INDEX IF NOT EXISTS idx_customers_id_number ON customers(id_number);
DROP INDEX IF EXISTS idx_clientes_active;
CREATE INDEX IF NOT EXISTS idx_customers_active ON customers(is_active);

-- products
DROP INDEX IF EXISTS idx_productos_empresa;
CREATE INDEX IF NOT EXISTS idx_products_company ON products(company_id);
DROP INDEX IF EXISTS idx_productos_codigo;
CREATE INDEX IF NOT EXISTS idx_products_code ON products(code);
DROP INDEX IF EXISTS idx_productos_categoria;
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
DROP INDEX IF EXISTS idx_productos_tipo;
CREATE INDEX IF NOT EXISTS idx_products_type ON products(type);
DROP INDEX IF EXISTS idx_productos_active;
CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);

-- invoices
DROP INDEX IF EXISTS idx_facturas_empresa;
CREATE INDEX IF NOT EXISTS idx_invoices_company ON invoices(company_id);
DROP INDEX IF EXISTS idx_facturas_sucursal;
CREATE INDEX IF NOT EXISTS idx_invoices_branch ON invoices(branch_id);
DROP INDEX IF EXISTS idx_facturas_cliente;
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
DROP INDEX IF EXISTS idx_facturas_numero;
CREATE INDEX IF NOT EXISTS idx_invoices_number ON invoices(invoice_number);
DROP INDEX IF EXISTS idx_facturas_estado;
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
DROP INDEX IF EXISTS idx_facturas_fecha;
CREATE INDEX IF NOT EXISTS idx_invoices_date ON invoices(issue_date);

-- invoice_items
DROP INDEX IF EXISTS idx_facturas_items_factura;
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);
DROP INDEX IF EXISTS idx_facturas_items_producto;
CREATE INDEX IF NOT EXISTS idx_invoice_items_product ON invoice_items(product_id);

-- payments
DROP INDEX IF EXISTS idx_pagos_empresa;
CREATE INDEX IF NOT EXISTS idx_payments_company ON payments(company_id);
DROP INDEX IF EXISTS idx_pagos_cliente;
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
DROP INDEX IF EXISTS idx_pagos_factura;
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
DROP INDEX IF EXISTS idx_pagos_fecha;
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);


-- ============================================================
-- PASO 23: RECREAR FUNCIONES EN INGLÉS
-- ============================================================

-- Función para crear empresa con owner
DROP FUNCTION IF EXISTS crear_empresa_con_owner CASCADE;

CREATE OR REPLACE FUNCTION create_company_with_owner(
    p_user_id UUID,
    p_rnc VARCHAR(11),
    p_legal_name VARCHAR(255),
    p_trade_name VARCHAR(255),
    p_address TEXT,
    p_phone VARCHAR(20),
    p_email VARCHAR(120),
    p_tax_regime VARCHAR(50)
)
RETURNS TABLE (
    company_id INTEGER,
    success BOOLEAN,
    message TEXT
) AS $$
DECLARE
    v_company_id INTEGER;
BEGIN
    -- Insertar la empresa
    INSERT INTO companies (
        rnc, legal_name, trade_name, address,
        phone, email, tax_regime, is_active
    )
    VALUES (
        p_rnc, p_legal_name, p_trade_name, p_address,
        p_phone, p_email, p_tax_regime, true
    )
    RETURNING id INTO v_company_id;

    -- Asignar al usuario como OWNER
    INSERT INTO company_users (
        company_id, user_id, company_role, is_owner
    )
    VALUES (
        v_company_id, p_user_id, 'owner', true
    );

    -- Actualizar company_id en users
    UPDATE users
    SET company_id = v_company_id
    WHERE id = p_user_id;

    RETURN QUERY SELECT v_company_id, true, 'Company created successfully'::TEXT;

EXCEPTION WHEN OTHERS THEN
    RETURN QUERY SELECT NULL::INTEGER, false, SQLERRM::TEXT;
END;
$$ LANGUAGE plpgsql;


-- Función para verificar si es admin de empresa
DROP FUNCTION IF EXISTS es_admin_empresa CASCADE;

CREATE OR REPLACE FUNCTION is_company_admin(
    p_user_id UUID,
    p_company_id INTEGER
)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1
        FROM company_users
        WHERE user_id = p_user_id
          AND company_id = p_company_id
          AND company_role IN ('owner', 'admin')
    );
END;
$$ LANGUAGE plpgsql;


-- Función para obtener rol del usuario en una empresa
DROP FUNCTION IF EXISTS obtener_rol_en_empresa CASCADE;

CREATE OR REPLACE FUNCTION get_user_role_in_company(
    p_user_id UUID,
    p_company_id INTEGER
)
RETURNS TEXT AS $$
DECLARE
    v_role TEXT;
BEGIN
    SELECT company_role INTO v_role
    FROM company_users
    WHERE user_id = p_user_id
      AND company_id = p_company_id;

    RETURN COALESCE(v_role, 'no_access');
END;
$$ LANGUAGE plpgsql;


-- Función para verificar permiso de usuario
DROP FUNCTION IF EXISTS usuario_tiene_permiso CASCADE;

CREATE OR REPLACE FUNCTION user_has_permission(
    p_user_id UUID,
    p_module VARCHAR,
    p_action VARCHAR
)
RETURNS BOOLEAN AS $$
DECLARE
    v_has_permission BOOLEAN;
BEGIN
    SELECT EXISTS (
        SELECT 1
        FROM users u
        JOIN role_permissions rp ON u.rol_id = rp.role_id
        JOIN permissions p ON rp.permission_id = p.id
        WHERE u.id = p_user_id
          AND p.module = p_module
          AND p.action = p_action
    ) INTO v_has_permission;

    RETURN v_has_permission;
END;
$$ LANGUAGE plpgsql;


-- Función para generar número de factura
DROP FUNCTION IF EXISTS generar_numero_factura CASCADE;

CREATE OR REPLACE FUNCTION generate_invoice_number(p_branch_id INTEGER)
RETURNS TEXT AS $$
DECLARE
    v_sequence RECORD;
    v_new_number INTEGER;
    v_invoice_number TEXT;
BEGIN
    -- Obtener la secuencia activa de la sucursal
    SELECT * INTO v_sequence
    FROM invoice_sequences
    WHERE branch_id = p_branch_id
      AND is_active = true
      AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
    ORDER BY created_at DESC
    LIMIT 1;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'No active sequence found for this branch';
    END IF;

    -- Incrementar número
    v_new_number := v_sequence.current_number + 1;

    -- Verificar límite
    IF v_new_number > v_sequence.end_number THEN
        RAISE EXCEPTION 'Sequence exhausted. Current: %, Limit: %',
            v_sequence.current_number, v_sequence.end_number;
    END IF;

    -- Actualizar secuencia
    UPDATE invoice_sequences
    SET current_number = v_new_number,
        updated_at = NOW()
    WHERE id = v_sequence.id;

    -- Formato: B01-00000001
    v_invoice_number := v_sequence.prefix || '-' || LPAD(v_new_number::TEXT, 8, '0');

    RETURN v_invoice_number;
END;
$$ LANGUAGE plpgsql;


-- ============================================================
-- PASO 24: RECREAR TRIGGERS
-- ============================================================

-- Trigger: crear sucursal principal al crear empresa
DROP TRIGGER IF EXISTS trigger_crear_sucursal_principal ON companies;
DROP FUNCTION IF EXISTS crear_sucursal_principal_empresa CASCADE;

CREATE OR REPLACE FUNCTION create_main_branch()
RETURNS TRIGGER AS $$
DECLARE
    v_code VARCHAR(10);
    v_ncf_series VARCHAR(10);
    v_count INTEGER;
BEGIN
    -- Generar código único por empresa
    SELECT COALESCE(COUNT(*), 0) + 1 INTO v_count
    FROM branches
    WHERE company_id = NEW.id;

    v_code := 'HQ' || LPAD(v_count::TEXT, 2, '0');
    v_ncf_series := 'B' || LPAD(v_count::TEXT, 2, '0');

    -- Crear la sucursal principal
    INSERT INTO branches (
        company_id, name, code, address, phone, email,
        ncf_series, warehouse, is_main, is_active
    ) VALUES (
        NEW.id, 'Main Office', v_code,
        COALESCE(NEW.address, ''),
        COALESCE(NEW.phone, ''),
        COALESCE(NEW.email, ''),
        v_ncf_series, TRUE, TRUE, TRUE
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_create_main_branch
    AFTER INSERT ON companies
    FOR EACH ROW
    EXECUTE FUNCTION create_main_branch();


-- Trigger: validar solo un owner por empresa
DROP TRIGGER IF EXISTS trigger_validar_owner ON company_users;
DROP FUNCTION IF EXISTS validar_un_owner_por_empresa CASCADE;

CREATE OR REPLACE FUNCTION validate_single_owner()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_owner = true THEN
        IF EXISTS (
            SELECT 1
            FROM company_users
            WHERE company_id = NEW.company_id
              AND is_owner = true
              AND id != COALESCE(NEW.id, 0)
        ) THEN
            RAISE EXCEPTION 'A company can only have one owner';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_single_owner
    BEFORE INSERT OR UPDATE ON company_users
    FOR EACH ROW
    EXECUTE FUNCTION validate_single_owner();


-- Trigger: solo una sucursal principal por empresa
DROP TRIGGER IF EXISTS trigger_validar_sucursal_principal ON branches;
DROP FUNCTION IF EXISTS validar_sucursal_principal CASCADE;

CREATE OR REPLACE FUNCTION validate_main_branch()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_main = true THEN
        UPDATE branches
        SET is_main = false
        WHERE company_id = NEW.company_id
          AND id != NEW.id
          AND is_main = true;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_main_branch
    BEFORE INSERT OR UPDATE ON branches
    FOR EACH ROW
    EXECUTE FUNCTION validate_main_branch();


-- Trigger: recalcular totales al modificar items de factura
DROP FUNCTION IF EXISTS calcular_totales_factura CASCADE;

CREATE OR REPLACE FUNCTION recalculate_invoice_totals()
RETURNS TRIGGER AS $$
DECLARE
    v_subtotal DECIMAL(15,2);
    v_total_tax DECIMAL(15,2);
    v_total DECIMAL(15,2);
    v_invoice_id INTEGER;
BEGIN
    -- Determinar el invoice_id según la operación
    IF TG_OP = 'DELETE' THEN
        v_invoice_id := OLD.invoice_id;
    ELSE
        v_invoice_id := NEW.invoice_id;
    END IF;

    -- Calcular totales desde los items
    SELECT
        COALESCE(SUM(subtotal), 0),
        COALESCE(SUM(tax_amount), 0),
        COALESCE(SUM(total), 0)
    INTO v_subtotal, v_total_tax, v_total
    FROM invoice_items
    WHERE invoice_id = v_invoice_id;

    -- Actualizar la factura
    UPDATE invoices
    SET subtotal = v_subtotal,
        tax_amount = v_total_tax,
        total = v_total - COALESCE(discount_amount, 0),
        updated_at = NOW()
    WHERE id = v_invoice_id;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_recalculate_totals_insert
    AFTER INSERT ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();

CREATE TRIGGER trigger_recalculate_totals_update
    AFTER UPDATE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();

CREATE TRIGGER trigger_recalculate_totals_delete
    AFTER DELETE ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION recalculate_invoice_totals();


-- Trigger: validar stock antes de facturar
DROP FUNCTION IF EXISTS validar_stock_factura CASCADE;

CREATE OR REPLACE FUNCTION validate_product_stock()
RETURNS TRIGGER AS $$
DECLARE
    v_product RECORD;
BEGIN
    SELECT * INTO v_product FROM products WHERE id = NEW.product_id;

    IF v_product.track_stock THEN
        IF v_product.stock < NEW.quantity THEN
            RAISE EXCEPTION 'Insufficient stock for %. Available: %, Requested: %',
                v_product.name, v_product.stock, NEW.quantity;
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_validate_stock
    BEFORE INSERT ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION validate_product_stock();


-- Trigger: descontar stock al facturar
DROP FUNCTION IF EXISTS descontar_stock_factura CASCADE;

CREATE OR REPLACE FUNCTION deduct_product_stock()
RETURNS TRIGGER AS $$
DECLARE
    v_product RECORD;
BEGIN
    SELECT * INTO v_product FROM products WHERE id = NEW.product_id;

    IF v_product.track_stock THEN
        UPDATE products
        SET stock = stock - NEW.quantity,
            updated_at = NOW()
        WHERE id = NEW.product_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_deduct_stock
    AFTER INSERT ON invoice_items
    FOR EACH ROW EXECUTE FUNCTION deduct_product_stock();


-- Trigger: restaurar stock al anular factura
DROP FUNCTION IF EXISTS restaurar_stock_factura CASCADE;

CREATE OR REPLACE FUNCTION restore_product_stock()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'voided' AND OLD.status != 'voided' THEN
        UPDATE products p
        SET stock = stock + ii.quantity,
            updated_at = NOW()
        FROM invoice_items ii
        WHERE ii.invoice_id = NEW.id
          AND ii.product_id = p.id
          AND p.track_stock = true;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_restore_stock
    AFTER UPDATE ON invoices
    FOR EACH ROW
    WHEN (NEW.status = 'voided' AND OLD.status != 'voided')
    EXECUTE FUNCTION restore_product_stock();


-- Trigger: updated_at automático
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_empresas_updated_at ON companies;
CREATE TRIGGER update_companies_updated_at
    BEFORE UPDATE ON companies
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_sucursales_updated_at ON branches;
CREATE TRIGGER update_branches_updated_at
    BEFORE UPDATE ON branches
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS trigger_productos_updated_at ON products;
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_customers_updated_at
    BEFORE UPDATE ON customers
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_facturas_updated_at ON invoices;
CREATE TRIGGER update_invoices_updated_at
    BEFORE UPDATE ON invoices
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_secuencias_updated_at ON invoice_sequences;
CREATE TRIGGER update_invoice_sequences_updated_at
    BEFORE UPDATE ON invoice_sequences
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- ============================================================
-- PASO 25: CREAR SECUENCIAS PARA SUCURSALES EXISTENTES
-- (Si ya tienes branches, asegura que tengan secuencias)
-- ============================================================

INSERT INTO invoice_sequences (branch_id, prefix, current_number, start_number, end_number, start_date)
SELECT
    b.id,
    COALESCE(b.ncf_series, 'B' || LPAD(b.id::TEXT, 2, '0')) as prefix,
    0 as current_number,
    1 as start_number,
    999999 as end_number,
    CURRENT_DATE
FROM branches b
WHERE NOT EXISTS (
    SELECT 1 FROM invoice_sequences s WHERE s.branch_id = b.id
)
AND b.is_active = true;


-- ============================================================
-- PASO 26: RE-HABILITAR TRIGGERS
-- ============================================================

ALTER TABLE companies ENABLE TRIGGER ALL;
ALTER TABLE branches ENABLE TRIGGER ALL;
ALTER TABLE company_users ENABLE TRIGGER ALL;


-- ============================================================
-- PASO 27: RECREAR VISTA
-- ============================================================

DROP VIEW IF EXISTS vista_rol_permisos;

CREATE OR REPLACE VIEW view_role_permissions AS
SELECT
    r.id as role_id,
    r.name as role_name,
    r.description as role_description,
    p.id as permission_id,
    p.module,
    p.action,
    p.name as permission_name
FROM roles r
LEFT JOIN role_permissions rp ON r.id = rp.role_id
LEFT JOIN permissions p ON rp.permission_id = p.id
ORDER BY r.name, p.module, p.action;


-- ============================================================
-- PASO 28: ACTUALIZAR SUPER ADMIN (mantener acceso)
-- ============================================================

UPDATE users
SET is_super_admin = true
WHERE email = 'erniepichardog@gmail.com';


-- ============================================================
-- VERIFICACIÓN FINAL
-- ============================================================

SELECT
    '✅ MIGRACIÓN COMPLETADA' as status,
    (SELECT COUNT(*) FROM companies) as total_companies,
    (SELECT COUNT(*) FROM branches) as total_branches,
    (SELECT COUNT(*) FROM customers) as total_customers,
    (SELECT COUNT(*) FROM products) as total_products,
    (SELECT COUNT(*) FROM users) as total_users;

-- Verificar tablas renombradas
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- ============================================================
-- FIN DE MIGRACIÓN
-- ============================================================

-- nombre_comercial → trade_name (si aún existe en español)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='nombre_comercial'
    ) THEN
        ALTER TABLE customers RENAME COLUMN nombre_comercial TO trade_name;
        RAISE NOTICE '✅ Renamed nombre_comercial → trade_name';
    ELSE
        RAISE NOTICE '⏭️  nombre_comercial already renamed or does not exist';
    END IF;
END $$;
 
-- ciudad → city
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='ciudad'
    ) THEN
        ALTER TABLE customers RENAME COLUMN ciudad TO city;
        RAISE NOTICE '✅ Renamed ciudad → city';
    ELSE
        RAISE NOTICE '⏭️  ciudad already renamed or does not exist';
    END IF;
END $$;
 
-- provincia → province
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='provincia'
    ) THEN
        ALTER TABLE customers RENAME COLUMN provincia TO province;
        RAISE NOTICE '✅ Renamed provincia → province';
    ELSE
        RAISE NOTICE '⏭️  provincia already renamed or does not exist';
    END IF;
END $$;
 
-- codigo_postal → zip_code
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='codigo_postal'
    ) THEN
        ALTER TABLE customers RENAME COLUMN codigo_postal TO zip_code;
        RAISE NOTICE '✅ Renamed codigo_postal → zip_code';
    ELSE
        RAISE NOTICE '⏭️  codigo_postal already renamed or does not exist';
    END IF;
END $$;
 
-- pais → country
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='pais'
    ) THEN
        ALTER TABLE customers RENAME COLUMN pais TO country;
        RAISE NOTICE '✅ Renamed pais → country';
    ELSE
        RAISE NOTICE '⏭️  pais already renamed or does not exist';
    END IF;
END $$;
 
-- aplica_itbis → has_tax
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='aplica_itbis'
    ) THEN
        ALTER TABLE customers RENAME COLUMN aplica_itbis TO has_tax;
        RAISE NOTICE '✅ Renamed aplica_itbis → has_tax';
    ELSE
        RAISE NOTICE '⏭️  aplica_itbis already renamed or does not exist';
    END IF;
END $$;
 
-- dias_credito → credit_days
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='dias_credito'
    ) THEN
        ALTER TABLE customers RENAME COLUMN dias_credito TO credit_days;
        RAISE NOTICE '✅ Renamed dias_credito → credit_days';
    ELSE
        RAISE NOTICE '⏭️  dias_credito already renamed or does not exist';
    END IF;
END $$;
 
-- limite_credito → credit_limit (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='limite_credito'
    ) THEN
        ALTER TABLE customers RENAME COLUMN limite_credito TO credit_limit;
        RAISE NOTICE '✅ Renamed limite_credito → credit_limit';
    ELSE
        RAISE NOTICE '⏭️  limite_credito already renamed or does not exist';
    END IF;
END $$;
 
-- notas → notes (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='notas'
    ) THEN
        ALTER TABLE customers RENAME COLUMN notas TO notes;
        RAISE NOTICE '✅ Renamed notas → notes';
    ELSE
        RAISE NOTICE '⏭️  notas already renamed or does not exist';
    END IF;
END $$;
 
-- nombre → name (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='nombre'
    ) THEN
        ALTER TABLE customers RENAME COLUMN nombre TO name;
        RAISE NOTICE '✅ Renamed nombre → name';
    ELSE
        RAISE NOTICE '⏭️  nombre already renamed or does not exist';
    END IF;
END $$;
 
-- tipo_identificacion → id_type (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='tipo_identificacion'
    ) THEN
        ALTER TABLE customers RENAME COLUMN tipo_identificacion TO id_type;
        RAISE NOTICE '✅ Renamed tipo_identificacion → id_type';
    ELSE
        RAISE NOTICE '⏭️  tipo_identificacion already renamed or does not exist';
    END IF;
END $$;
 
-- identificacion → id_number (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='identificacion'
    ) THEN
        ALTER TABLE customers RENAME COLUMN identificacion TO id_number;
        RAISE NOTICE '✅ Renamed identificacion → id_number';
    ELSE
        RAISE NOTICE '⏭️  identificacion already renamed or does not exist';
    END IF;
END $$;
 
-- tipo_cliente → customer_type (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='tipo_cliente'
    ) THEN
        ALTER TABLE customers RENAME COLUMN tipo_cliente TO customer_type;
        RAISE NOTICE '✅ Renamed tipo_cliente → customer_type';
    ELSE
        RAISE NOTICE '⏭️  tipo_cliente already renamed or does not exist';
    END IF;
END $$;
 
-- direccion → address (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='direccion'
    ) THEN
        ALTER TABLE customers RENAME COLUMN direccion TO address;
        RAISE NOTICE '✅ Renamed direccion → address';
    ELSE
        RAISE NOTICE '⏭️  direccion already renamed or does not exist';
    END IF;
END $$;
 
-- telefono → phone (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='telefono'
    ) THEN
        ALTER TABLE customers RENAME COLUMN telefono TO phone;
        RAISE NOTICE '✅ Renamed telefono → phone';
    ELSE
        RAISE NOTICE '⏭️  telefono already renamed or does not exist';
    END IF;
END $$;
 
-- empresa_id → company_id (si aún no fue renombrado)
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name='customers' AND column_name='empresa_id'
    ) THEN
        ALTER TABLE customers RENAME COLUMN empresa_id TO company_id;
        RAISE NOTICE '✅ Renamed empresa_id → company_id';
    ELSE
        RAISE NOTICE '⏭️  empresa_id already renamed or does not exist';
    END IF;
END $$;
 
 
-- ============================================================
-- PASO 3: VERIFICAR TAMBIÉN LA TABLA CLIENTES (DUPLICADO)
-- Si quedó la tabla clientes vieja, la eliminamos
-- ============================================================
 
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.tables
        WHERE table_schema = 'public' AND table_name = 'clientes'
    ) THEN
        -- Solo eliminar si customers ya tiene datos (o está vacía y clientes igual)
        -- Primero revisar si customers tiene los datos migrados
        RAISE NOTICE '⚠️  La tabla clientes aún existe. Verificar si los datos se migraron antes de eliminar.';
        RAISE NOTICE 'Para eliminarla manualmente ejecuta: DROP TABLE IF EXISTS clientes CASCADE;';
    ELSE
        RAISE NOTICE '✅ No hay tabla clientes duplicada';
    END IF;
END $$;
 
 
-- ============================================================
-- PASO 4: ASEGURAR UNIQUE CONSTRAINT EN customers
-- ============================================================
 
-- Eliminar constraint antiguo si existe
ALTER TABLE customers
    DROP CONSTRAINT IF EXISTS clientes_empresa_id_identificacion_key;
 
ALTER TABLE customers
    DROP CONSTRAINT IF EXISTS unique_identificacion_empresa;
 
-- Crear constraint correcto
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints
        WHERE table_name = 'customers'
        AND constraint_name = 'customers_unique_id_company'
    ) THEN
        ALTER TABLE customers
            ADD CONSTRAINT customers_unique_id_company
            UNIQUE(id_number, company_id);
        RAISE NOTICE '✅ Unique constraint added to customers';
    END IF;
END $$;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'customers'
ORDER BY ordinal_position;
 
 DO $$ BEGIN
  -- tipo_identificacion → id_type
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='tipo_identificacion'
  ) THEN
    ALTER TABLE customers RENAME COLUMN tipo_identificacion TO id_type;
    RAISE NOTICE 'Renombrado: tipo_identificacion → id_type';
  END IF;
END $$;
 
DO $$ BEGIN
  -- identificacion → id_number
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='identificacion'
  ) THEN
    ALTER TABLE customers RENAME COLUMN identificacion TO id_number;
    RAISE NOTICE 'Renombrado: identificacion → id_number';
  END IF;
END $$;
 
DO $$ BEGIN
  -- nombre → name
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='nombre'
  ) THEN
    ALTER TABLE customers RENAME COLUMN nombre TO name;
    RAISE NOTICE 'Renombrado: nombre → name';
  END IF;
END $$;
 
DO $$ BEGIN
  -- nombre_comercial → trade_name
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='nombre_comercial'
  ) THEN
    ALTER TABLE customers RENAME COLUMN nombre_comercial TO trade_name;
    RAISE NOTICE 'Renombrado: nombre_comercial → trade_name';
  END IF;
END $$;
 
DO $$ BEGIN
  -- tipo_cliente → customer_type
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='tipo_cliente'
  ) THEN
    ALTER TABLE customers RENAME COLUMN tipo_cliente TO customer_type;
    RAISE NOTICE 'Renombrado: tipo_cliente → customer_type';
  END IF;
END $$;
 
DO $$ BEGIN
  -- direccion → address
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='direccion'
  ) THEN
    ALTER TABLE customers RENAME COLUMN direccion TO address;
    RAISE NOTICE 'Renombrado: direccion → address';
  END IF;
END $$;
 
DO $$ BEGIN
  -- telefono → phone
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='telefono'
  ) THEN
    ALTER TABLE customers RENAME COLUMN telefono TO phone;
    RAISE NOTICE 'Renombrado: telefono → phone';
  END IF;
END $$;
 
DO $$ BEGIN
  -- ciudad → city
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='ciudad'
  ) THEN
    ALTER TABLE customers RENAME COLUMN ciudad TO city;
    RAISE NOTICE 'Renombrado: ciudad → city';
  END IF;
END $$;
 
DO $$ BEGIN
  -- provincia → province
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='provincia'
  ) THEN
    ALTER TABLE customers RENAME COLUMN provincia TO province;
    RAISE NOTICE 'Renombrado: provincia → province';
  END IF;
END $$;
 
DO $$ BEGIN
  -- codigo_postal → zip_code
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='codigo_postal'
  ) THEN
    ALTER TABLE customers RENAME COLUMN codigo_postal TO zip_code;
    RAISE NOTICE 'Renombrado: codigo_postal → zip_code';
  END IF;
END $$;
 
DO $$ BEGIN
  -- pais → country
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='pais'
  ) THEN
    ALTER TABLE customers RENAME COLUMN pais TO country;
    RAISE NOTICE 'Renombrado: pais → country';
  END IF;
END $$;
 
DO $$ BEGIN
  -- aplica_itbis → has_tax
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='aplica_itbis'
  ) THEN
    ALTER TABLE customers RENAME COLUMN aplica_itbis TO has_tax;
    RAISE NOTICE 'Renombrado: aplica_itbis → has_tax';
  END IF;
END $$;
 
DO $$ BEGIN
  -- limite_credito → credit_limit
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='limite_credito'
  ) THEN
    ALTER TABLE customers RENAME COLUMN limite_credito TO credit_limit;
    RAISE NOTICE 'Renombrado: limite_credito → credit_limit';
  END IF;
END $$;
 
DO $$ BEGIN
  -- dias_credito → credit_days
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='dias_credito'
  ) THEN
    ALTER TABLE customers RENAME COLUMN dias_credito TO credit_days;
    RAISE NOTICE 'Renombrado: dias_credito → credit_days';
  END IF;
END $$;
 
DO $$ BEGIN
  -- notas → notes
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='notas'
  ) THEN
    ALTER TABLE customers RENAME COLUMN notas TO notes;
    RAISE NOTICE 'Renombrado: notas → notes';
  END IF;
END $$;
 
DO $$ BEGIN
  -- empresa_id → company_id
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='empresa_id'
  ) THEN
    ALTER TABLE customers RENAME COLUMN empresa_id TO company_id;
    RAISE NOTICE 'Renombrado: empresa_id → company_id';
  END IF;
END $$;
 
-- ============================================================
-- 3. Agregar columnas que pueden no existir aún
-- ============================================================
 
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='avatar_url'
  ) THEN
    ALTER TABLE customers ADD COLUMN avatar_url VARCHAR(500);
    RAISE NOTICE 'Agregado: avatar_url';
  END IF;
END $$;
 
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='celular'
  ) THEN
    ALTER TABLE customers ADD COLUMN celular VARCHAR(20);
    RAISE NOTICE 'Agregado: celular';
  END IF;
END $$;
 
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name='customers' AND column_name='country'
  ) THEN
    ALTER TABLE customers ADD COLUMN country VARCHAR(100) DEFAULT 'República Dominicana';
    RAISE NOTICE 'Agregado: country';
  END IF;
END $$;
 
-- ============================================================
-- 4. Eliminar TODOS los triggers viejos de customers
-- que puedan referenciar columnas en español
-- ============================================================
 
DO $$ 
DECLARE
  r RECORD;
BEGIN
  FOR r IN 
    SELECT trigger_name 
    FROM information_schema.triggers 
    WHERE event_object_table = 'customers'
  LOOP
    EXECUTE 'DROP TRIGGER IF EXISTS ' || r.trigger_name || ' ON customers';
    RAISE NOTICE 'Trigger eliminado: %', r.trigger_name;
  END LOOP;
END $$;
 
-- ============================================================
-- 5. Recrear trigger de updated_at limpio (sin columnas en español)
-- ============================================================
 
CREATE OR REPLACE FUNCTION update_customers_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
 
DROP TRIGGER IF EXISTS trigger_customers_updated_at ON customers;
CREATE TRIGGER trigger_customers_updated_at
  BEFORE UPDATE ON customers
  FOR EACH ROW
  EXECUTE FUNCTION update_customers_updated_at();

  CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL,
    customer_id INTEGER NOT NULL,
    invoice_id INTEGER NOT NULL,
    amount DECIMAL(15, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(30) NOT NULL CHECK (
        payment_method IN ('efectivo', 'tarjeta', 'transferencia', 'cheque')
    ),
    payment_reference VARCHAR(120),
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'applied' CHECK (
        status IN ('applied', 'cancelled')
    ),
    notes TEXT,
    created_by UUID,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT payments_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    CONSTRAINT payments_customer_id_fkey
        FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE RESTRICT,
    CONSTRAINT payments_invoice_id_fkey
        FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE RESTRICT,
    CONSTRAINT payments_created_by_fkey
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_payments_company ON payments(company_id);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payments_date ON payments(payment_date);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);
CREATE INDEX IF NOT EXISTS idx_payments_method ON payments(payment_method);
CREATE INDEX IF NOT EXISTS idx_payments_reference ON payments(payment_reference);

CREATE OR REPLACE FUNCTION update_payments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_payments_updated_at ON payments;
CREATE TRIGGER trigger_payments_updated_at
    BEFORE UPDATE ON payments
    FOR EACH ROW
    EXECUTE FUNCTION update_payments_updated_at();

CREATE TABLE IF NOT EXISTS user_preferences (
    user_id UUID PRIMARY KEY,
    theme VARCHAR(20) NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'system')),
    density VARCHAR(20) NOT NULL DEFAULT 'comfortable' CHECK (density IN ('comfortable', 'compact')),
    language VARCHAR(20) NOT NULL DEFAULT 'es-DO',
    date_format VARCHAR(20) NOT NULL DEFAULT 'dd/mm/yyyy' CHECK (
        date_format IN ('dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd')
    ),
    sidebar_collapsed BOOLEAN NOT NULL DEFAULT FALSE,
    reduce_motion BOOLEAN NOT NULL DEFAULT FALSE,
    show_dashboard_totals BOOLEAN NOT NULL DEFAULT TRUE,
    email_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    invoice_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    payment_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    report_notifications BOOLEAN NOT NULL DEFAULT TRUE,
    marketing_notifications BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT user_preferences_user_id_fkey
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_language ON user_preferences(language);


-- ------------------------------------------------------------
-- COMPANY SETTINGS
-- Configuracion operativa de facturacion y correo por empresa
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS company_settings (
    company_id INTEGER PRIMARY KEY,
    currency VARCHAR(10) NOT NULL DEFAULT 'RD$',
    tax_rate DECIMAL(5, 2) NOT NULL DEFAULT 18.00 CHECK (tax_rate >= 0 AND tax_rate <= 100),
    payment_terms_days INTEGER NOT NULL DEFAULT 30 CHECK (payment_terms_days >= 0 AND payment_terms_days <= 365),
    default_invoice_notes TEXT,
    invoice_footer TEXT,
    email_reply_to VARCHAR(120),
    email_cc VARCHAR(120),
    email_signature TEXT,
    auto_send_invoice BOOLEAN NOT NULL DEFAULT FALSE,
    attach_pdf_to_email BOOLEAN NOT NULL DEFAULT TRUE,
    send_payment_receipt BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT company_settings_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_company_settings_currency ON company_settings(currency);


-- ------------------------------------------------------------
-- GENERATED REPORTS
-- Historial de reportes con snapshot para descarga posterior
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS generated_reports (
    id BIGSERIAL PRIMARY KEY,
    company_id INTEGER NOT NULL,
    report_type VARCHAR(30) NOT NULL CHECK (
        report_type IN ('ventas', 'ingresos', 'itbis', 'clientes', 'productos', '607')
    ),
    report_name VARCHAR(120) NOT NULL,
    format VARCHAR(20) NOT NULL CHECK (
        format IN ('pdf', 'excel', 'csv', 'txt')
    ),
    period_start DATE,
    period_end DATE,
    filters JSONB NOT NULL DEFAULT '{}'::JSONB,
    summary JSONB NOT NULL DEFAULT '{}'::JSONB,
    payload JSONB NOT NULL DEFAULT '{}'::JSONB,
    row_count INTEGER NOT NULL DEFAULT 0 CHECK (row_count >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'ready' CHECK (status IN ('ready', 'failed')),
    file_name VARCHAR(255),
    file_url VARCHAR(500),
    generated_by UUID,
    created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT generated_reports_company_id_fkey
        FOREIGN KEY (company_id) REFERENCES companies(id) ON DELETE CASCADE,
    CONSTRAINT generated_reports_generated_by_fkey
        FOREIGN KEY (generated_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_generated_reports_company ON generated_reports(company_id);
CREATE INDEX IF NOT EXISTS idx_generated_reports_type ON generated_reports(report_type);
CREATE INDEX IF NOT EXISTS idx_generated_reports_format ON generated_reports(format);
CREATE INDEX IF NOT EXISTS idx_generated_reports_created_at ON generated_reports(created_at);


-- ------------------------------------------------------------
-- TRIGGER DE updated_at AUTOMATICO
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION update_generic_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_user_preferences_updated_at ON user_preferences;
CREATE TRIGGER trigger_user_preferences_updated_at
    BEFORE UPDATE ON user_preferences
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_company_settings_updated_at ON company_settings;
CREATE TRIGGER trigger_company_settings_updated_at
    BEFORE UPDATE ON company_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

DROP TRIGGER IF EXISTS trigger_generated_reports_updated_at ON generated_reports;
CREATE TRIGGER trigger_generated_reports_updated_at
    BEFORE UPDATE ON generated_reports
    FOR EACH ROW
    EXECUTE FUNCTION update_generic_updated_at();

-- ============================================================
-- FIN
-- ============================================================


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


-- 3. Eliminar triggers viejos que suelen romper el signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
DROP TRIGGER IF EXISTS trigger_handle_new_user ON auth.users;
DROP TRIGGER IF EXISTS trigger_create_user_profile ON auth.users;

DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_created() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_updated() CASCADE;


-- 4. Crear funcion segura para insertar o reparar el perfil publico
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
        is_active,
        is_super_admin,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        NEW.email,
        NULLIF(TRIM(v_metadata ->> 'first_name'), ''),
        NULLIF(TRIM(v_metadata ->> 'last_name'), ''),
        NULLIF(TRIM(v_metadata ->> 'phone'), ''),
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
        updated_at = NOW();

    RETURN NEW;
END;
$$;


-- 5. Mantener sincronizado email y metadata cuando el auth user cambie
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
        first_name = COALESCE(NULLIF(TRIM(v_metadata ->> 'first_name'), ''), first_name),
        last_name = COALESCE(NULLIF(TRIM(v_metadata ->> 'last_name'), ''), last_name),
        phone = COALESCE(NULLIF(TRIM(v_metadata ->> 'phone'), ''), phone),
        updated_at = NOW()
    WHERE id = NEW.id;

    RETURN NEW;
END;
$$;


-- 6. Recrear triggers correctos
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_created();

CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email, raw_user_meta_data ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_updated();


-- 7. Backfill de perfiles faltantes para auth.users ya existentes
INSERT INTO public.users (
    id,
    email,
    first_name,
    last_name,
    phone,
    is_active,
    is_super_admin,
    created_at,
    updated_at
)
SELECT
    au.id,
    au.email,
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'first_name', '')), ''),
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'last_name', '')), ''),
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'phone', '')), ''),
    TRUE,
    FALSE,
    COALESCE(au.created_at, NOW()),
    NOW()
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL;


-- 8. Verificacion final
SELECT
    'AUTH SIGNUP FIX READY' AS status,
    (SELECT COUNT(*) FROM auth.users) AS auth_users,
    (SELECT COUNT(*) FROM public.users) AS public_users;

-- ============================================================
-- FIX: Error "Database error saving new user" en signup
-- Ejecutar en Supabase SQL Editor
-- ============================================================
 
-- PASO 1: Eliminar triggers viejos que rompen el signup
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP TRIGGER IF EXISTS on_auth_user_updated ON auth.users;
DROP TRIGGER IF EXISTS trigger_handle_new_user ON auth.users;
DROP TRIGGER IF EXISTS trigger_create_user_profile ON auth.users;
 
-- Eliminar funciones viejas
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_created() CASCADE;
DROP FUNCTION IF EXISTS public.handle_auth_user_updated() CASCADE;
 
 
-- PASO 2: Asegurar que la tabla users tiene todas las columnas necesarias
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS first_name  VARCHAR(100);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_name   VARCHAR(100);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone       VARCHAR(20);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_url  VARCHAR(500);
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS rol_id      INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS company_id  INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_active   BOOLEAN DEFAULT TRUE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_super_admin BOOLEAN DEFAULT FALSE;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS last_login  TIMESTAMPTZ;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS created_at  TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS updated_at  TIMESTAMPTZ DEFAULT NOW();
 
 
-- PASO 3: Función nueva para INSERT en signup
-- SECURITY DEFINER = corre con permisos del owner, no del usuario
CREATE OR REPLACE FUNCTION public.handle_auth_user_created()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
    INSERT INTO public.users (
        id,
        email,
        first_name,
        last_name,
        phone,
        is_active,
        is_super_admin,
        created_at,
        updated_at
    )
    VALUES (
        NEW.id,
        NEW.email,
        NULLIF(TRIM(v_meta ->> 'first_name'), ''),
        NULLIF(TRIM(v_meta ->> 'last_name'), ''),
        NULLIF(TRIM(v_meta ->> 'phone'), ''),
        TRUE,
        FALSE,
        COALESCE(NEW.created_at, NOW()),
        NOW()
    )
    -- Si el usuario ya existe (e.g. confirmación de email), actualizar sin fallar
    ON CONFLICT (id) DO UPDATE SET
        email      = EXCLUDED.email,
        first_name = COALESCE(EXCLUDED.first_name, public.users.first_name),
        last_name  = COALESCE(EXCLUDED.last_name,  public.users.last_name),
        phone      = COALESCE(EXCLUDED.phone,       public.users.phone),
        updated_at = NOW();
 
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        -- Loguear el error sin bloquear el signup
        RAISE WARNING 'handle_auth_user_created error: %', SQLERRM;
        RETURN NEW;
END;
$$;
 
 
-- PASO 4: Función para UPDATE (sync de email/metadata)
CREATE OR REPLACE FUNCTION public.handle_auth_user_updated()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::jsonb);
BEGIN
    UPDATE public.users
    SET
        email      = NEW.email,
        first_name = COALESCE(NULLIF(TRIM(v_meta ->> 'first_name'), ''), first_name),
        last_name  = COALESCE(NULLIF(TRIM(v_meta ->> 'last_name'),  ''), last_name),
        phone      = COALESCE(NULLIF(TRIM(v_meta ->> 'phone'),      ''), phone),
        updated_at = NOW()
    WHERE id = NEW.id;
 
    RETURN NEW;
EXCEPTION
    WHEN OTHERS THEN
        RAISE WARNING 'handle_auth_user_updated error: %', SQLERRM;
        RETURN NEW;
END;
$$;
 
 
-- PASO 5: Recrear triggers sobre auth.users
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_created();
 
CREATE TRIGGER on_auth_user_updated
    AFTER UPDATE OF email, raw_user_meta_data ON auth.users
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_auth_user_updated();
 
 
-- PASO 6: Backfill — crear perfiles para usuarios auth que no tienen perfil público
INSERT INTO public.users (
    id, email, first_name, last_name, phone,
    is_active, is_super_admin, created_at, updated_at
)
SELECT
    au.id,
    au.email,
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'first_name', '')), ''),
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'last_name',  '')), ''),
    NULLIF(TRIM(COALESCE(au.raw_user_meta_data ->> 'phone',      '')), ''),
    TRUE, FALSE,
    COALESCE(au.created_at, NOW()),
    NOW()
FROM auth.users au
LEFT JOIN public.users pu ON pu.id = au.id
WHERE pu.id IS NULL
ON CONFLICT (id) DO NOTHING;
 
 
-- PASO 7: Asegurar que el super admin tiene sus datos
UPDATE public.users
SET is_super_admin = TRUE
WHERE email = 'erniepichardog@gmail.com';
 
 
-- VERIFICACIÓN
SELECT
    'FIX APLICADO CORRECTAMENTE' AS status,
    (SELECT COUNT(*) FROM auth.users)   AS auth_users,
    (SELECT COUNT(*) FROM public.users) AS public_users,
    (SELECT COUNT(*) FROM information_schema.triggers
     WHERE trigger_name = 'on_auth_user_created') AS trigger_exists;
