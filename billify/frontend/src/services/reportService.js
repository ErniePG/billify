/**
 * Servicio de Reportes (Report Service) — Frontend
 * Centraliza las llamadas a la API de reportes.
 * RF-16 y RF-17 del proyecto Billify.
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const getHeaders = () => ({
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
  'Content-Type': 'application/json'
})

// ============================================================
// REPORTES DE VENTAS — RF-16
// ============================================================

/**
 * Obtiene reporte de ventas con filtros.
 * @param {number} companyId - company_id (antes empresa_id)
 * @param {object} filters - { date_from, date_to, customer_id, branch_id }
 */
export const getSalesReport = async (companyId, filters = {}) => {
  let url = `${API_URL}/reports/sales?company_id=${companyId}`
  if (filters.date_from) url += `&date_from=${filters.date_from}`
  if (filters.date_to) url += `&date_to=${filters.date_to}`
  // customer_id / branch_id (nombres ya en inglés)
  if (filters.customer_id) url += `&customer_id=${filters.customer_id}`
  if (filters.branch_id) url += `&branch_id=${filters.branch_id}`

  const response = await fetch(url, { headers: getHeaders() })
  return response.json()
}

/**
 * Obtiene reporte de ingresos por período.
 * RF-17: Resumen con totales, impuestos y montos pendientes.
 * @param {number} companyId
 * @param {string} dateFrom - Fecha inicio
 * @param {string} dateTo - Fecha fin
 */
export const getIncomeReport = async (companyId, dateFrom, dateTo) => {
  let url = `${API_URL}/reports/income?company_id=${companyId}`
  if (dateFrom) url += `&date_from=${dateFrom}`
  if (dateTo) url += `&date_to=${dateTo}`

  const response = await fetch(url, { headers: getHeaders() })
  return response.json()
}

/**
 * Obtiene reporte de ventas por cliente.
 * @param {number} companyId
 * @param {object} filters - { date_from, date_to }
 */
export const getCustomerSalesReport = async (companyId, filters = {}) => {
  let url = `${API_URL}/reports/customers?company_id=${companyId}`
  if (filters.date_from) url += `&date_from=${filters.date_from}`
  if (filters.date_to) url += `&date_to=${filters.date_to}`

  const response = await fetch(url, { headers: getHeaders() })
  return response.json()
}

/**
 * Obtiene reporte de ventas por producto.
 * @param {number} companyId
 * @param {object} filters - { date_from, date_to }
 */
export const getProductSalesReport = async (companyId, filters = {}) => {
  let url = `${API_URL}/reports/products?company_id=${companyId}`
  if (filters.date_from) url += `&date_from=${filters.date_from}`
  if (filters.date_to) url += `&date_to=${filters.date_to}`

  const response = await fetch(url, { headers: getHeaders() })
  return response.json()
}

// ============================================================
// EXPORTACIÓN — Excel y PDF
// ============================================================

/**
 * Descarga un reporte en el formato especificado.
 * @param {number} companyId
 * @param {string} reportType - Tipo de reporte ('ventas', 'ingresos', etc.)
 * @param {string} format - 'excel' o 'pdf'
 * @param {object} filters - Filtros adicionales
 */
export const downloadReport = async (companyId, reportType, format = 'excel', filters = {}) => {
  let url = `${API_URL}/reports/download?company_id=${companyId}&type=${reportType}&format=${format}`
  if (filters.date_from) url += `&date_from=${filters.date_from}`
  if (filters.date_to) url += `&date_to=${filters.date_to}`

  const response = await fetch(url, {
    headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
  })

  if (!response.ok) throw new Error('Error downloading report')

  // Obtener el blob del archivo
  const blob = await response.blob()
  const ext = format === 'excel' ? 'xlsx' : 'pdf'
  const filename = `reporte_${reportType}_${new Date().toISOString().split('T')[0]}.${ext}`

  // Trigger de descarga en el browser
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

// ============================================================
// TIPOS DE REPORTE — constantes
// ============================================================

/** Tipos de reporte disponibles */
export const REPORT_TYPES = [
  { value: 'ventas', label: 'Reporte de Ventas' },
  { value: 'ingresos', label: 'Reporte de Ingresos' },
  { value: 'clientes', label: 'Ventas por Cliente' },
  { value: 'productos', label: 'Ventas por Producto' },
  { value: '606', label: 'Reporte 606 - Compras' },
  { value: '607', label: 'Reporte 607 - Ventas' }
]