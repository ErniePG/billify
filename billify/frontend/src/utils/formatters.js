/**
 * Utilidades de Formateo (Formatters) — Frontend
 * Funciones para mostrar datos de la BD migrada en la UI.
 * Usadas en todas las páginas y modales de Billify.
 */

import { getStoredUserPreferences } from './userPreferences'

// ============================================================
// MONEDA Y N?MEROS
// ============================================================

/**
 * Formatea un número como moneda dominicana.
 * @param {number} amount - Valor numérico
 * @param {string} currency - Prefijo ('RD$' por defecto)
 * @returns {string} "RD$ 1,250.00"
 */
export const formatCurrency = (amount, currency = 'RD$') => {
  if (amount === null || amount === undefined || isNaN(amount)) return `${currency} 0.00`
  const language = getStoredUserPreferences().language || 'es-DO'
  return `${currency} ${parseFloat(amount).toLocaleString(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

/**
 * Formatea un porcentaje.
 * @param {number} value
 * @returns {string} "18.00%"
 */
export const formatPercent = (value) => {
  if (!value && value !== 0) return '0%'
  return `${parseFloat(value).toFixed(2)}%`
}

// ============================================================
// FECHAS
// ============================================================

/**
 * Formatea una fecha ISO en formato dominicano DD/MM/YYYY.
 * ?salo para mostrar issue_date, due_date, payment_date, etc.
 * @param {string} dateString - Fecha ISO "2025-02-24"
 * @returns {string} "24/02/2025"
 */
export const formatDate = (dateString) => {
  if (!dateString) return ''
  try {
    const [year, month, day] = dateString.split('T')[0].split('-')
    const dateFormat = getStoredUserPreferences().date_format

    if (dateFormat === 'mm/dd/yyyy') return `${month}/${day}/${year}`
    if (dateFormat === 'yyyy-mm-dd') return `${year}-${month}-${day}`
    return `${day}/${month}/${year}`
  } catch {
    return dateString
  }
}

/**
 * Formatea fecha con hora.
 * @param {string} dateString - ISO con hora
 * @returns {string} "24/02/2025 10:30 AM"
 */
export const formatDateTime = (dateString) => {
  if (!dateString) return ''
  try {
    const date = new Date(dateString)
    const language = getStoredUserPreferences().language || 'es-DO'
    return date.toLocaleString(language, {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    })
  } catch {
    return dateString
  }
}

/**
 * Retorna fecha de hoy en formato ISO YYYY-MM-DD.
 * Para el campo issue_date del modal de facturas.
 */
export const todayISO = () => new Date().toISOString().split('T')[0]

/**
 * Calcula la fecha de vencimiento sumando días a una fecha.
 * Para calcular due_date a partir de issue_date + credit_days.
 * @param {string} issueDateISO - issue_date en formato ISO
 * @param {number} creditDays - credit_days del cliente (antes dias_credito)
 * @returns {string} due_date en formato ISO
 */
export const calcDueDate = (issueDateISO, creditDays = 30) => {
  if (!issueDateISO) return todayISO()
  const date = new Date(issueDateISO)
  date.setDate(date.getDate() + parseInt(creditDays))
  return date.toISOString().split('T')[0]
}

// ============================================================
// ESTADOS DE FACTURA
// ============================================================

/**
 * Configuración visual de estados de factura.
 * Campo: status en invoices (antes estado en facturas).
 */
export const INVOICE_STATUS_CONFIG = {
  pendiente: {
    label: 'Pendiente',
    badgeClass: 'bg-yellow-100 text-yellow-800 border-yellow-300',
    dotClass: 'bg-yellow-400'
  },
  pagada: {
    label: 'Pagada',
    badgeClass: 'bg-green-100 text-green-800 border-green-300',
    dotClass: 'bg-green-500'
  },
  parcial: {
    label: 'Pago Parcial',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300',
    dotClass: 'bg-blue-500'
  },
  vencida: {
    label: 'Vencida',
    badgeClass: 'bg-red-100 text-red-800 border-red-300',
    dotClass: 'bg-red-500'
  },
  voided: {
    label: 'Anulada',
    badgeClass: 'bg-gray-100 text-gray-500 border-gray-300',
    dotClass: 'bg-gray-400'
  }
}

/**
 * Retorna la etiqueta legible de un estado de factura.
 * @param {string} status - status (antes estado)
 */
export const formatInvoiceStatus = (status) => {
  return INVOICE_STATUS_CONFIG[status]?.label || status
}

/**
 * Retorna las clases CSS del badge de estado.
 * @param {string} status
 */
export const getStatusBadgeClass = (status) => {
  return INVOICE_STATUS_CONFIG[status]?.badgeClass ||
    'bg-gray-100 text-gray-600 border-gray-300'
}

// ============================================================
// IDENTIFICACIONES
// ============================================================

/**
 * Formatea un número de identificación dominicano.
 * ?salo con id_number y id_type de customers (antes identificacion/tipo_identificacion).
 * @param {string} idNumber - id_number sin formato
 * @param {string} idType - id_type: 'cedula' | 'rnc' | 'pasaporte'
 * @returns {string} Número formateado
 */
export const formatIdNumber = (idNumber, idType = 'cedula') => {
  if (!idNumber) return ''
  const clean = idNumber.replace(/\D/g, '')

  if (idType === 'cedula' && clean.length === 11) {
    return `${clean.slice(0, 3)}-${clean.slice(3, 10)}-${clean.slice(10)}`
  }
  if (idType === 'rnc') {
    if (clean.length === 9) return `${clean.slice(0, 3)}-${clean.slice(3, 8)}-${clean.slice(8)}`
    if (clean.length === 11) return `${clean.slice(0, 3)}-${clean.slice(3, 8)}-${clean.slice(8)}`
  }
  return idNumber
}

/**
 * Etiquetas legibles para los tipos de identificación.
 * id_type en customers (antes tipo_identificacion).
 */
export const ID_TYPE_LABELS = {
  cedula: 'Cédula',
  rnc: 'RNC',
  pasaporte: 'Pasaporte',
  otro: 'Otro'
}

// ============================================================
// CLIENTES Y TIPOS
// ============================================================

/**
 * Etiquetas para tipos de cliente.
 * customer_type en customers (antes tipo_cliente).
 */
export const CUSTOMER_TYPE_LABELS = {
  persona: 'Persona Física',
  empresa: 'Empresa / RNC'
}

export const formatCustomerType = (type) => CUSTOMER_TYPE_LABELS[type] || type

// ============================================================
// PRODUCTOS
// ============================================================

/**
 * Etiquetas para tipos de producto.
 * type en products (antes tipo en productos).
 */
export const PRODUCT_TYPE_LABELS = {
  producto: 'Producto',
  servicio: 'Servicio'
}

export const formatProductType = (type) => PRODUCT_TYPE_LABELS[type] || type

// ============================================================
// M?TODOS DE PAGO
// ============================================================

/**
 * Etiquetas para métodos de pago.
 * payment_method en payments (antes metodo_pago).
 */
export const PAYMENT_METHOD_LABELS = {
  efectivo: 'Efectivo',
  tarjeta: 'Tarjeta',
  transferencia: 'Transferencia Bancaria',
  cheque: 'Cheque',
  stripe: 'Stripe Checkout'
}

export const formatPaymentMethod = (method) => PAYMENT_METHOD_LABELS[method] || method

// ============================================================
// SUCURSALES
// ============================================================

/**
 * Retorna el nombre de una sucursal.
 * Usa el campo name (antes nombre en sucursales).
 * A?ade "(Principal)" si is_main es true (antes is_principal).
 * @param {object} branch - Objeto branch con name e is_main
 */
export const formatBranchName = (branch) => {
  if (!branch) return ''
  return branch.is_main ? `${branch.name} (Principal)` : branch.name
}

// ============================================================
// N?MEROS DE FACTURA
// ============================================================

/**
 * Formatea el número de factura.
 * invoice_number en invoices (antes numero_factura).
 * Ejemplo: B01-00000001
 */
export const formatInvoiceNumber = (invoiceNumber) => invoiceNumber || 'N/A'

// ============================================================
// REG?MENES FISCALES
// ============================================================

/**
 * Etiquetas para regímenes fiscales.
 * tax_regime en companies (antes regimen_fiscal en empresas).
 */
export const TAX_REGIME_LABELS = {
  Normal: 'Régimen Normal',
  Simplificado: 'Régimen Simplificado'
}

export const formatTaxRegime = (regime) => TAX_REGIME_LABELS[regime] || regime

// ============================================================
// ROLES DE EMPRESA
// ============================================================

/**
 * Etiquetas para roles en empresa.
 * company_role en company_users (antes rol_empresa en empresa_usuarios).
 */
export const COMPANY_ROLE_LABELS = {
  owner: 'Propietario',
  admin: 'Administrador',
  contador: 'Contador',
  cajero: 'Cajero',
  vendedor: 'Vendedor',
  empleado: 'Empleado'
}

export const formatCompanyRole = (role) => COMPANY_ROLE_LABELS[role] || role

