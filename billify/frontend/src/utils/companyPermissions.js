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

const ALL_COMPANY_ROLES = [
  COMPANY_ROLES.OWNER,
  COMPANY_ROLES.ADMIN,
  COMPANY_ROLES.CONTADOR,
  COMPANY_ROLES.CAJERO,
  COMPANY_ROLES.VENDEDOR,
  COMPANY_ROLES.EMPLEADO,
]

const MODULE_RULES = {
  dashboard: ALL_COMPANY_ROLES,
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
  configuracion: ALL_COMPANY_ROLES,
  usuarios: [],
}

const PERMISSION_RULES = {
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

export const isSuperAdminUser = (user) =>
  user?.is_super_admin === true ||
  String(user?.email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL

export const normalizeCompanyRole = (role, isSuperAdmin = false) => {
  if (isSuperAdmin) return COMPANY_ROLES.SUPER_ADMIN
  return role ? String(role).trim().toLowerCase() : null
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

export const getCompanyAccess = (role, { isSuperAdmin = false } = {}) => {
  const normalizedRole = normalizeCompanyRole(role, isSuperAdmin)

  const canAccessModule = (moduleKey) => {
    if (isSuperAdmin) return true
    if (moduleKey === 'configuracion') return true
    return hasAllowedRole(normalizedRole, MODULE_RULES[moduleKey] || [])
  }

  const can = (permissionKey) => {
    if (isSuperAdmin) return true
    return hasAllowedRole(normalizedRole, PERMISSION_RULES[permissionKey] || [])
  }

  return {
    role: normalizedRole,
    isSuperAdmin,
    can,
    canAccessModule,
  }
}
