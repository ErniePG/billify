/**
 * Servicio de Pagos (Payment Service) — Frontend
 * Centraliza las llamadas a la API de pagos.
 * Usa los endpoints migrados con la nueva estructura.
 */

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const getHeaders = () => ({
  'Authorization': `Bearer ${localStorage.getItem('token')}`,
  'Content-Type': 'application/json'
})

// ============================================================
// PAGOS — /payments (antes /pagos)
// ============================================================

/**
 * Lista pagos de una empresa con filtros opcionales.
 * @param {number} companyId - company_id (antes empresa_id)
 * @param {object} filters - { invoice_id, customer_id, payment_method, status, date_from, date_to, search }
 */
export const getPayments = async (companyId, filters = {}) => {
  const params = new URLSearchParams()
  if (companyId) params.set('company_id', companyId)
  if (filters.invoice_id) params.set('invoice_id', filters.invoice_id)
  if (filters.customer_id) params.set('customer_id', filters.customer_id)
  if (filters.payment_method && filters.payment_method !== 'all') {
    params.set('payment_method', filters.payment_method)
  }
  if (filters.status && filters.status !== 'all') params.set('status', filters.status)
  if (filters.date_from) params.set('date_from', filters.date_from)
  if (filters.date_to) params.set('date_to', filters.date_to)
  if (filters.search) params.set('search', filters.search)

  const response = await fetch(`${API_URL}/payments?${params.toString()}`, { headers: getHeaders() })
  return response.json()
}

/**
 * Registra un nuevo pago para una factura.
 * @param {object} data - {
 *   invoice_id,     — invoice_id (antes factura_id)
 *   company_id,     — company_id (antes empresa_id)
 *   customer_id,    — customer_id (antes cliente_id)
 *   amount,         — amount (antes monto)
 *   payment_method, — payment_method (antes metodo_pago)
 *   payment_reference, — payment_reference (antes referencia_pago)
 *   payment_date,   — payment_date (antes fecha_pago)
 *   notes           — notes (antes notas)
 * }
 */
export const registerPayment = async (data) => {
  const response = await fetch(`${API_URL}/payments`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify(data)
  })
  return response.json()
}

/**
 * Obtiene los pagos de una factura específica.
 * @param {number} invoiceId - invoice_id (antes factura_id)
 */
export const getPaymentsByInvoice = async (invoiceId) => {
  const response = await fetch(`${API_URL}/payments?invoice_id=${invoiceId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Obtiene el detalle de un pago.
 * @param {number} paymentId
 */
export const getPaymentById = async (paymentId) => {
  const response = await fetch(`${API_URL}/payments/${paymentId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Retorna las cuentas por cobrar de una empresa (facturas pendientes).
 * @param {number} companyId
 */
export const getReceivables = async (companyId) => {
  const response = await fetch(`${API_URL}/payments/receivables?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

/**
 * Obtiene estadísticas de pagos de una empresa.
 * @param {number} companyId
 */
export const getPaymentStats = async (companyId) => {
  const response = await fetch(`${API_URL}/payments/stats?company_id=${companyId}`, {
    headers: getHeaders()
  })
  return response.json()
}

// ============================================================
// MÉTODOS DE PAGO — constantes y helpers
// ============================================================

/** Métodos de pago válidos con sus etiquetas */
export const PAYMENT_METHODS = [
  { value: 'efectivo', label: 'Efectivo' },
  { value: 'tarjeta', label: 'Tarjeta' },
  { value: 'transferencia', label: 'Transferencia Bancaria' },
  { value: 'cheque', label: 'Cheque' }
]

/**
 * Retorna la etiqueta legible de un método de pago.
 * @param {string} method - payment_method (antes metodo_pago)
 */
export const getPaymentMethodLabel = (method) => {
  const found = PAYMENT_METHODS.find(m => m.value === method)
  return found ? found.label : method
}
