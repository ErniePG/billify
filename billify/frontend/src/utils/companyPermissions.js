import { COMPANY_ROLE_LABELS } from './formatters'

export const SUPER_ADMIN_EMAIL = 'erniepichardog@gmail.com'

export const COMPANY_ROLES = {
  OWNER: 'owner',
  ADMIN: 'admin',
  CONTADOR: 'contador',
  CAJERO: 'cajero',
  VENDEDOR: 'vendedor',
  EMPLEADO: 'empleado',
  SUPER_ADMIN: 'super_admin',
}

export const ALL_COMPANY_ROLES = [
  COMPANY_ROLES.OWNER,
  COMPANY_ROLES.ADMIN,
  COMPANY_ROLES.CONTADOR,
  COMPANY_ROLES.CAJERO,
  COMPANY_ROLES.VENDEDOR,
  COMPANY_ROLES.EMPLEADO,
]

export const MODULE_LABELS = {
  dashboard: 'Dashboard',
  facturas: 'Facturas',
  pagos: 'Pagos',
  clientes: 'Clientes',
  productos: 'Productos',
  reportes: 'Reportes',
  empresas: 'Empresas',
  configuracion: 'Configuracion',
  usuarios: 'Usuarios',
}

export const PERMISSION_LABELS = {
  manage_company: 'Gestionar empresa',
  manage_members: 'Gestionar miembros',
  manage_branches: 'Gestionar sucursales',
  manage_settings: 'Gestionar configuracion',
  view_reports: 'Ver reportes',
  manage_reports: 'Generar reportes',
  view_payments: 'Ver pagos',
  manage_payments: 'Registrar pagos',
  view_invoices: 'Ver facturas',
  create_invoice: 'Crear facturas',
  manage_credit_notes: 'Notas de credito/debito',
  void_invoice: 'Anular facturas',
  view_customers: 'Ver clientes',
  manage_customers: 'Gestionar clientes',
  view_products: 'Ver productos',
  manage_products: 'Gestionar productos',
}

export const DEFAULT_MODULE_RULES = {
  dashboard: [...ALL_COMPANY_ROLES],
  facturas: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  pagos: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
  ],
  clientes: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  productos: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  reportes: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
  ],
  empresas: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
  ],
  configuracion: [...ALL_COMPANY_ROLES],
  usuarios: [],
}

export const DEFAULT_PERMISSION_RULES = {
  manage_company: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
  manage_members: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
  manage_branches: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
  manage_settings: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
  view_reports: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN, COMPANY_ROLES.CONTADOR],
  manage_reports: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN, COMPANY_ROLES.CONTADOR],
  view_payments: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN, COMPANY_ROLES.CONTADOR, COMPANY_ROLES.CAJERO],
  manage_payments: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN, COMPANY_ROLES.CONTADOR, COMPANY_ROLES.CAJERO],
  view_invoices: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  create_invoice: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  manage_credit_notes: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
  ],
  void_invoice: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
  view_customers: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  manage_customers: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  view_products: [
    COMPANY_ROLES.OWNER,
    COMPANY_ROLES.ADMIN,
    COMPANY_ROLES.CONTADOR,
    COMPANY_ROLES.CAJERO,
    COMPANY_ROLES.VENDEDOR,
  ],
  manage_products: [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN],
}

const normalizeRole = (role) => {
  const candidate = String(role || '').trim().toLowerCase()
  return ALL_COMPANY_ROLES.includes(candidate) ? candidate : null
}

const normalizeRoleList = (value, fallback = []) => {
  const values = Array.isArray(value) ? value : value == null ? fallback : [value]
  const normalized = values
    .map((item) => normalizeRole(item))
    .filter(Boolean)

  return normalized.length > 0 ? [...new Set(normalized)] : [...fallback]
}

export const buildDefaultPermissionOverrides = () => ({
  modules: Object.fromEntries(
    Object.entries(DEFAULT_MODULE_RULES).map(([key, value]) => [key, [...value]])
  ),
  permissions: Object.fromEntries(
    Object.entries(DEFAULT_PERMISSION_RULES).map(([key, value]) => [key, [...value]])
  ),
})

export const normalizePermissionOverrides = (rawValue = {}) => {
  const overrides = buildDefaultPermissionOverrides()
  if (!rawValue || typeof rawValue !== 'object') return overrides

  Object.entries(DEFAULT_MODULE_RULES).forEach(([moduleKey, fallback]) => {
    const candidate = rawValue?.modules?.[moduleKey]
    if (candidate !== undefined) {
      overrides.modules[moduleKey] = normalizeRoleList(candidate, fallback)
    }
  })

  Object.entries(DEFAULT_PERMISSION_RULES).forEach(([permissionKey, fallback]) => {
    const candidate = rawValue?.permissions?.[permissionKey]
    if (candidate !== undefined) {
      overrides.permissions[permissionKey] = normalizeRoleList(candidate, fallback)
    }
  })

  return overrides
}

export const isSuperAdminUser = (user) =>
  user?.is_super_admin === true ||
  String(user?.email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL

export const normalizeCompanyRole = (role, isSuperAdmin = false) => {
  if (isSuperAdmin) return COMPANY_ROLES.SUPER_ADMIN
  return normalizeRole(role)
}

export const resolveCompanyRole = (company, isSuperAdmin = false) => {
  if (isSuperAdmin) return COMPANY_ROLES.SUPER_ADMIN
  if (!company) return null
  if (company.is_owner) return COMPANY_ROLES.OWNER
  return normalizeCompanyRole(company.my_role || company.company_role || company.role)
}

export const formatWorkspaceRoleLabel = (role, isSuperAdmin = false) => {
  if (isSuperAdmin || role === COMPANY_ROLES.SUPER_ADMIN) return 'Super Administrador'
  return COMPANY_ROLE_LABELS[role] || 'Sin rol'
}

const hasAllowedRole = (role, allowedRoles = []) => Boolean(role) && allowedRoles.includes(role)

export const getCompanyAccess = (
  role,
  { isSuperAdmin = false, permissionOverrides = null } = {}
) => {
  const normalizedRole = normalizeCompanyRole(role, isSuperAdmin)
  const overrides = normalizePermissionOverrides(permissionOverrides)

  const canAccessModule = (moduleKey) => {
    if (isSuperAdmin) return true
    if (moduleKey === 'configuracion') return true
    return hasAllowedRole(normalizedRole, overrides.modules[moduleKey] || [])
  }

  const can = (permissionKey) => {
    if (isSuperAdmin) return true
    return hasAllowedRole(normalizedRole, overrides.permissions[permissionKey] || [])
  }

  return {
    role: normalizedRole,
    isSuperAdmin,
    permissionOverrides: overrides,
    can,
    canAccessModule,
  }
}
