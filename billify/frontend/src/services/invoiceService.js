/**
 * Servicio de Facturas (Invoice Service)
 * Centraliza todas las llamadas a la API de facturas.
 * Usa los nuevos endpoints migrados: /invoices, /branches, /customers, /products.
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

/** Obtiene el token de autenticación del localStorage */
const getHeaders = () => ({
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
  'Content-Type': 'application/json'
})

// ============================================================
// FACTURAS — /invoices (antes /facturas)
// ============================================================

/**
 * Lista facturas de una empresa con filtros opcionales.
 * @param {number} companyId - company_id (antes empresa_id)
 * @param {object} filters - { branch_id, customer_id, status, date_from, date_to, search }
 */
export const getInvoices = async (companyId, filters = {}) => {
  // company_id en lugar de empresa_id
  let url = `${API_URL}/invoices?company_id=${companyId}`

  // status en lugar de estado
  if (filters.status && filters.status !== 'all') url += `&status=${filters.status}`
  // branch_id en lugar de sucursal_id
  if (filters.branch_id && filters.branch_id !== 'all') url += `&branch_id=${filters.branch_id}`
  if (filters.customer_id) url += `&customer_id=${filters.customer_id}`
  if (filters.date_from) url += `&date_from=${filters.date_from}`
  if (filters.date_to) url += `&date_to=${filters.date_to}`
  if (filters.search) url += `&search=${encodeURIComponent(filters.search)}`

  const response = await fetch(url, { headers: getHeaders() })
  return response.json()
}

/**
 * Obtiene el detalle completo de una factura con sus ítems.
 * @param {number} invoiceId - ID de la factura
 */
export const getInvoice = async (invoiceId) => {
  const response = await fetch(`${API_URL}/invoices/${invoiceId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Crea una nueva factura.
 * @param {object} data - {
 *   company_id, branch_id, customer_id,
 *   issue_date, due_date,
 *   items: [{ product_id, quantity, discount_percent }],
 *   discount_percent, notes, terms
 * }
 */
export const createInvoice = async (data) => {
  const response = await fetch(`${API_URL}/invoices`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data)
  })
  return response.json()
}

/**
 * Anula una factura.
 * Nuevo endpoint: PUT /invoices/:id/void (antes DELETE /facturas/:id)
 * @param {number} invoiceId
 * @param {string} voidReason - void_reason (antes motivo_anulacion)
 */
export const voidInvoice = async (invoiceId, voidReason) => {
  const response = await fetch(`${API_URL}/invoices/${invoiceId}/void`, {
    method: 'PUT',
    headers: getHeaders(),
    body: JSON.stringify({ void_reason: voidReason })
  })
  return response.json()
}

/**
 * Obtiene estadísticas de facturas de una empresa.
 * @param {number} companyId
 */
export const getInvoiceStats = async (companyId) => {
  const response = await fetch(`${API_URL}/invoices/stats?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

// ============================================================
// CATÁLOGOS PARA EL MODAL DE FACTURAS
// ============================================================

/**
 * Carga clientes activos de una empresa.
 * Nuevo endpoint: /customers (antes /clientes)
 * Retorna clientes con campo 'name' (antes 'nombre').
 */
export const getCustomersForInvoice = async (companyId) => {
  const response = await fetch(`${API_URL}/customers?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Carga productos activos de una empresa.
 * Nuevo endpoint: /products (antes /productos)
 * Retorna productos con campos: name, code, price, has_tax, tax_rate, track_stock.
 */
export const getProductsForInvoice = async (companyId) => {
  const response = await fetch(`${API_URL}/products?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Carga sucursales de una empresa.
 * Nuevo endpoint: /branches (antes /sucursales)
 * Retorna sucursales con campos: name, is_main (antes nombre, is_principal).
 */
export const getBranchesForInvoice = async (companyId) => {
  const response = await fetch(`${API_URL}/branches?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

// ============================================================
// HELPER: Calcular totales de un ítem (lógica del frontend)
// ============================================================

/**
 * Calcula los totales de un ítem de factura.
 * Usa los nuevos nombres de campo del producto:
 *   price (antes precio), has_tax (antes itbis), tax_rate (antes tasa_itbis).
 *
 * @param {object} product - Producto con campos migrados
 * @param {number} quantity - Cantidad solicitada
 * @param {number} discountPercent - Porcentaje de descuento del ítem
 * @returns {object} { subtotal, discountAmount, taxAmount, total }
 */
export const calculateItemTotals = (product, quantity, discountPercent = 0) => {
  const qty = parseFloat(quantity) || 0
  const price = parseFloat(product.price) || 0   // price (antes precio)
  const disc = parseFloat(discountPercent) || 0
  // tax_rate (antes tasa_itbis), default 18
  const taxRate = parseFloat(product.tax_rate || 18)

  const gross = qty * price
  const discountAmount = gross * (disc / 100)
  const subtotal = gross - discountAmount

  // has_tax (antes itbis)
  const taxAmount = product.has_tax ? subtotal * (taxRate / 100) : 0
  const total = subtotal + taxAmount

  return {
    subtotal: parseFloat(subtotal.toFixed(2)),
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    taxAmount: parseFloat(taxAmount.toFixed(2)),
    total: parseFloat(total.toFixed(2))
  }
}

/**
 * Calcula los totales generales de una factura a partir de sus ítems.
 *
 * @param {Array} items - Lista de ítems con subtotal, taxAmount, total
 * @param {number} globalDiscountPercent - Descuento general de la factura
 * @returns {object} { subtotal, taxAmount, discountAmount, total }
 */
export const calculateInvoiceTotals = (items, globalDiscountPercent = 0) => {
  const subtotal = items.reduce((sum, item) => sum + parseFloat(item.subtotal || 0), 0)
  const taxAmount = items.reduce((sum, item) => sum + parseFloat(item.taxAmount || item.tax_amount || 0), 0)

  const discountAmount = subtotal * (parseFloat(globalDiscountPercent) / 100)
  const total = subtotal + taxAmount - discountAmount

  return {
    subtotal: parseFloat(subtotal.toFixed(2)),
    taxAmount: parseFloat(taxAmount.toFixed(2)),
    discountAmount: parseFloat(discountAmount.toFixed(2)),
    total: parseFloat(total.toFixed(2))
  }
}