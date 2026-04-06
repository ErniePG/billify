"""
Constantes del Sistema (Constants)
Valores fijos usados en toda la aplicación.
Refleja los valores de la BD migrada a inglés.
"""

# ============================================================
# ROLES DE EMPRESA (company_users.company_role)
# Antes: rol_empresa en empresa_usuarios
# ============================================================
class CompanyRoles:
    OWNER = 'owner'
    ADMIN = 'admin'
    CONTADOR = 'contador'
    CAJERO = 'cajero'
    VENDEDOR = 'vendedor'
    EMPLEADO = 'empleado'

    # Roles con permisos de administración
    ADMIN_ROLES = [OWNER, ADMIN]

    # Roles que pueden consultar facturas
    INVOICE_VIEW_ROLES = [OWNER, ADMIN, CAJERO, CONTADOR, VENDEDOR]

    # Roles que pueden crear facturas
    INVOICE_WRITE_ROLES = [OWNER, ADMIN, CAJERO, VENDEDOR]

    # Roles que pueden registrar y consultar pagos
    PAYMENT_ROLES = [OWNER, ADMIN, CONTADOR, CAJERO]

    # Roles que pueden generar y consultar reportes
    REPORT_ROLES = [OWNER, ADMIN, CONTADOR]

    # Roles que pueden consultar clientes
    CUSTOMER_VIEW_ROLES = [OWNER, ADMIN, CAJERO, CONTADOR, VENDEDOR]

    # Roles que pueden administrar clientes
    CUSTOMER_WRITE_ROLES = [OWNER, ADMIN, CAJERO, VENDEDOR]

    # Roles que pueden consultar productos
    PRODUCT_VIEW_ROLES = [OWNER, ADMIN, CAJERO, CONTADOR, VENDEDOR]

    # Roles que pueden administrar productos
    PRODUCT_WRITE_ROLES = [OWNER, ADMIN]

    # Roles que pueden anular facturas
    VOID_ROLES = [OWNER, ADMIN]

    ALL = [OWNER, ADMIN, CONTADOR, CAJERO, VENDEDOR, EMPLEADO]


# ============================================================
# ESTADOS DE FACTURA (invoices.status)
# Antes: estado en facturas
# ============================================================
class InvoiceStatus:
    PENDING = 'pendiente'
    PAID = 'pagada'
    PARTIAL = 'parcial'
    OVERDUE = 'vencida'
    VOIDED = 'voided'

    # Estados que permiten registrar pagos
    PAYABLE = [PENDING, PARTIAL, OVERDUE]

    # Estados que permiten anulación
    VOIDABLE = [PENDING, PARTIAL, OVERDUE]

    ALL = [PENDING, PAID, PARTIAL, OVERDUE, VOIDED]


# ============================================================
# MÉTODOS DE PAGO (payments.payment_method)
# Antes: metodo_pago en pagos
# ============================================================
class PaymentMethods:
    CASH = 'efectivo'
    CARD = 'tarjeta'
    TRANSFER = 'transferencia'
    CHECK = 'cheque'

    ALL = [CASH, CARD, TRANSFER, CHECK]

    LABELS = {
        CASH: 'Efectivo',
        CARD: 'Tarjeta',
        TRANSFER: 'Transferencia Bancaria',
        CHECK: 'Cheque'
    }


# ============================================================
# TIPOS DE IDENTIFICACIÓN (customers.id_type)
# Antes: tipo_identificacion en clientes
# ============================================================
class IdTypes:
    CEDULA = 'cedula'
    RNC = 'rnc'
    PASSPORT = 'pasaporte'
    OTHER = 'otro'

    ALL = [CEDULA, RNC, PASSPORT, OTHER]


# ============================================================
# TIPOS DE PRODUCTO (products.type)
# Antes: tipo en productos
# ============================================================
class ProductTypes:
    PRODUCT = 'producto'
    SERVICE = 'servicio'

    ALL = [PRODUCT, SERVICE]


# ============================================================
# TIPOS DE CLIENTE (customers.customer_type)
# Antes: tipo_cliente en clientes
# ============================================================
class CustomerTypes:
    PERSON = 'persona'
    COMPANY = 'empresa'

    ALL = [PERSON, COMPANY]


# ============================================================
# RÉGIMEN FISCAL (companies.tax_regime)
# Antes: regimen_fiscal en empresas
# ============================================================
class TaxRegimes:
    NORMAL = 'Normal'
    SIMPLIFIED = 'Simplificado'

    ALL = [NORMAL, SIMPLIFIED]


# ============================================================
# IMPUESTOS
# ============================================================
class TaxRates:
    ITBIS_STANDARD = 18.00      # Tasa ITBIS estándar RD
    ITBIS_REDUCED = 16.00       # Tasa ITBIS reducida
    ITBIS_EXEMPT = 0.00         # Exento de ITBIS


# ============================================================
# ACCIONES DE AUDITORÍA (invoice_audit.action)
# Antes: accion en auditoria_facturas
# ============================================================
class AuditActions:
    CREATE = 'create'
    EDIT = 'edit'
    VOID = 'void'
    PAY = 'pay'
    SEND_EMAIL = 'send_email'

    ALL = [CREATE, EDIT, VOID, PAY, SEND_EMAIL]


# ============================================================
# TIPOS DE REPORTE (generated_reports.report_type)
# Antes: tipo_reporte en reportes_generados
# ============================================================
class ReportTypes:
    SALES = 'ventas'
    INCOME = 'ingresos'
    TAX = 'itbis'
    CUSTOMERS = 'clientes'
    PRODUCTS = 'productos'
    REPORT_606 = '606'
    REPORT_607 = '607'

    ALL = [SALES, INCOME, TAX, CUSTOMERS, PRODUCTS, REPORT_606, REPORT_607]


# ============================================================
# FORMATOS DE REPORTE (generated_reports.format)
# Antes: formato en reportes_generados
# ============================================================
class ReportFormats:
    PDF = 'pdf'
    EXCEL = 'excel'
    CSV = 'csv'
    TXT = 'txt'

    ALL = [PDF, EXCEL, CSV, TXT]


# ============================================================
# BUCKETS DE SUPABASE STORAGE
# Nombres no cambiaron con la migración
# ============================================================
class StorageBuckets:
    AVATARS = 'avatars'             # Avatares de usuarios
    PRODUCTOS = 'productos'         # Imágenes de productos (mantiene nombre)
    EMPRESAS = 'empresas'           # Logos de empresas (mantiene nombre)
    AVATARES_CLIENTES = 'avatares-clientes'  # Avatares de clientes (mantiene nombre)


# ============================================================
# CONFIGURACIÓN GENERAL
# ============================================================
PAGINATION_DEFAULT = 20         # Registros por página por defecto
PAGINATION_MAX = 100            # Máximo registros por página
MAX_FILE_SIZE_MB = 5            # Tamaño máximo de archivos en MB
DEFAULT_CREDIT_DAYS = 30        # Días de crédito por defecto (credit_days en customers)
DEFAULT_TAX_RATE = 18.00        # Tasa de ITBIS por defecto (tax_rate en products)
