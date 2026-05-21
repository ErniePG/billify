import { parseApiResponse } from '../utils/apiResponse'
import { API_URL } from '../config/api'

/**
 * useApi.js — Helper centralizado de llamadas a la API
 * 
 * Todos los endpoints ya usan los nombres migrados:
 *   /companies  (antes /empresas)
 *   /branches   (antes /sucursales)
 *   /customers  (antes /clientes)
 *   /products   (antes /productos)
 *   /invoices   (antes /facturas)
 *   /payments   (antes /pagos)
 *   /users      (igual)
 * 
 * FIX 401: El token se obtiene de localStorage en cada llamada,
 * no al importar el módulo, para que siempre esté fresco.
 */

/** Siempre obtiene el token actualizado en el momento de cada request */
const getHeaders = () => {
  const token = localStorage.getItem('token')
  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  }
}

/** Headers para multipart/form-data (subida de archivos — sin Content-Type) */
const getFileHeaders = () => {
  const token = localStorage.getItem('token')
  return {
    'Authorization': `Bearer ${token}`
    // NO incluir Content-Type aquí — el browser lo pone automáticamente con el boundary
  }
}

/** Wrapper genérico de fetch que maneja errores de red */
const apiFetch = async (url, options = {}) => {
  const response = await fetch(url, options)
  return parseApiResponse(response)
}

// ============================================================
// EMPRESAS → /companies
// ============================================================
export const dashboardApi = {
  getOverview: (companyId) =>
    apiFetch(`${API_URL}/dashboard/overview?company_id=${companyId}`, { headers: getHeaders() }),
}

export const empresasApi = {
  getAll: () =>
    apiFetch(`${API_URL}/companies`, { headers: getHeaders() }),

  getById: (id) =>
    apiFetch(`${API_URL}/companies/${id}`, { headers: getHeaders() }),

  create: (data) =>
    apiFetch(`${API_URL}/companies`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiFetch(`${API_URL}/companies/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  uploadLogo: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiFetch(`${API_URL}/companies/upload-logo`, {
      method: 'POST',
      headers: getFileHeaders(),
      body: formData
    })
  },

  delete: (id) =>
    apiFetch(`${API_URL}/companies/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    }),

  // Gestión de miembros
  getMembers: (id) =>
    apiFetch(`${API_URL}/companies/${id}/members`, { headers: getHeaders() }),

  inviteMember: (id, data) =>
    apiFetch(`${API_URL}/companies/${id}/members/invite`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  updateMemberRole: (companyId, userId, role) =>
    apiFetch(`${API_URL}/companies/${companyId}/members/${userId}/role`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ company_role: role })
    }),

  removeMember: (companyId, userId) =>
    apiFetch(`${API_URL}/companies/${companyId}/members/${userId}`, {
      method: 'DELETE',
      headers: getHeaders()
    })
}

// ============================================================
// SUCURSALES → /branches
// ============================================================
export const sucursalesApi = {
  getByCompany: (companyId) =>
    apiFetch(`${API_URL}/branches?company_id=${companyId}`, { headers: getHeaders() }),

  getById: (id) =>
    apiFetch(`${API_URL}/branches/${id}`, { headers: getHeaders() }),

  create: (data) =>
    apiFetch(`${API_URL}/branches`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiFetch(`${API_URL}/branches/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiFetch(`${API_URL}/branches/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    })
}

// ============================================================
// CLIENTES → /customers
// ============================================================
export const clientesApi = {
  getAll: (companyId, params = {}) => {
    let url = `${API_URL}/customers?company_id=${companyId}`
    if (params.search) url += `&search=${encodeURIComponent(params.search)}`
    if (params.customer_type) url += `&customer_type=${params.customer_type}`
    return apiFetch(url, { headers: getHeaders() })
  },

  getById: (id) =>
    apiFetch(`${API_URL}/customers/${id}`, { headers: getHeaders() }),

  create: (data) =>
    apiFetch(`${API_URL}/customers`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiFetch(`${API_URL}/customers/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiFetch(`${API_URL}/customers/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    }),

  getStats: (companyId) =>
    apiFetch(`${API_URL}/customers/stats?company_id=${companyId}`, { headers: getHeaders() }),

  /**
   * Sube avatar de cliente.
   * FIX CORS: endpoint corregido a /customers/upload-avatar
   * (antes era /clientes/upload-avatar — ese endpoint no existe → CORS preflight falla)
   */
  uploadAvatar: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiFetch(`${API_URL}/customers/upload-avatar`, {
      method: 'POST',
      headers: getFileHeaders(), // Sin Content-Type para multipart
      body: formData
    })
  }
}

// ============================================================
// PRODUCTOS → /products
// ============================================================
export const productosApi = {
  getAll: (companyId, params = {}) => {
    let url = `${API_URL}/products?company_id=${companyId}`
    if (params.search) url += `&search=${encodeURIComponent(params.search)}`
    if (params.type) url += `&type=${params.type}`
    if (params.category_id) url += `&category_id=${params.category_id}`
    if (params.branch_id) url += `&branch_id=${params.branch_id}`
    return apiFetch(url, { headers: getHeaders() })
  },

  getById: (id) =>
    apiFetch(`${API_URL}/products/${id}`, { headers: getHeaders() }),

  create: (data) =>
    apiFetch(`${API_URL}/products`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  update: (id, data) =>
    apiFetch(`${API_URL}/products/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  delete: (id) =>
    apiFetch(`${API_URL}/products/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    }),

  getStats: (companyId, params = {}) => {
    let url = `${API_URL}/products/stats?company_id=${companyId}`
    if (params.branch_id) url += `&branch_id=${params.branch_id}`
    return apiFetch(url, { headers: getHeaders() })
  },

  getCategories: (companyId) => {
    const params = new URLSearchParams()
    if (companyId) params.set('company_id', companyId)
    return apiFetch(`${API_URL}/categories${params.toString() ? `?${params.toString()}` : ''}`, { headers: getHeaders() })
  },

  createCategory: (data) =>
    apiFetch(`${API_URL}/categories`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  updateCategory: (id, data) =>
    apiFetch(`${API_URL}/categories/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  deleteCategory: (id) =>
    apiFetch(`${API_URL}/categories/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    }),

  getUnits: (companyId) =>
    apiFetch(`${API_URL}/product-units?company_id=${companyId}`, { headers: getHeaders() }),

  createUnit: (data) =>
    apiFetch(`${API_URL}/product-units`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  updateUnit: (id, data) =>
    apiFetch(`${API_URL}/product-units/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  deleteUnit: (id) =>
    apiFetch(`${API_URL}/product-units/${id}`, {
      method: 'DELETE',
      headers: getHeaders()
    }),

  /** Sube imagen de producto al bucket 'productos' */
  uploadImage: (file) => {
    const formData = new FormData()
    formData.append('file', file)
    return apiFetch(`${API_URL}/products/upload-image`, {
      method: 'POST',
      headers: getFileHeaders(),
      body: formData
    })
  }
}

// ============================================================
// FACTURAS → /invoices
// ============================================================
export const facturasApi = {
  getAll: (companyId, filters = {}) => {
    let url = `${API_URL}/invoices?company_id=${companyId}`
    if (filters.status && filters.status !== 'all') url += `&status=${filters.status}`
    if (filters.branch_id) url += `&branch_id=${filters.branch_id}`
    if (filters.customer_id) url += `&customer_id=${filters.customer_id}`
    if (filters.date_from) url += `&date_from=${filters.date_from}`
    if (filters.date_to) url += `&date_to=${filters.date_to}`
    if (filters.search) url += `&search=${encodeURIComponent(filters.search)}`
    if (filters.limit) url += `&limit=${filters.limit}`
    return apiFetch(url, { headers: getHeaders() })
  },

  getById: (id) =>
    apiFetch(`${API_URL}/invoices/${id}`, { headers: getHeaders() }),

  precheck: (data) =>
    apiFetch(`${API_URL}/invoices/precheck`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  create: (data) =>
    apiFetch(`${API_URL}/invoices`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  /**
   * Anula una factura.
   * PUT /invoices/:id/void — NO es DELETE
   * void_reason (antes motivo_anulacion)
   */
  void: (id, voidReason) =>
    apiFetch(`${API_URL}/invoices/${id}/void`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ void_reason: voidReason })
    }),

  createCreditNote: (invoiceId, data) =>
    apiFetch(`${API_URL}/invoices/${invoiceId}/credit-notes`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  createDebitNote: (invoiceId, data) =>
    apiFetch(`${API_URL}/invoices/${invoiceId}/debit-notes`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  sendEmail: (invoiceId) =>
    apiFetch(`${API_URL}/invoices/${invoiceId}/send-email`, {
      method: 'POST',
      headers: getHeaders()
    }),

  getStats: (companyId) =>
    apiFetch(`${API_URL}/invoices/stats?company_id=${companyId}`, { headers: getHeaders() })
}

// ============================================================
// PAGOS → /payments
// ============================================================
export const pagosApi = {
  getAll: (companyId, filters = {}) => {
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
    return apiFetch(`${API_URL}/payments?${params.toString()}`, { headers: getHeaders() })
  },

  getByInvoice: (invoiceId) =>
    apiFetch(`${API_URL}/payments?invoice_id=${invoiceId}`, { headers: getHeaders() }),

  getById: (id) =>
    apiFetch(`${API_URL}/payments/${id}`, { headers: getHeaders() }),

  create: (data) =>
    apiFetch(`${API_URL}/payments`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  getReceivables: (companyId) =>
    apiFetch(`${API_URL}/payments/receivables?company_id=${companyId}`, { headers: getHeaders() }),

  sendReceivableReminder: (invoiceId) =>
    apiFetch(`${API_URL}/payments/receivables/${invoiceId}/send-reminder`, {
      method: 'POST',
      headers: getHeaders()
    }),

  getStats: (companyId) =>
    apiFetch(`${API_URL}/payments/stats?company_id=${companyId}`, { headers: getHeaders() })
}

// ============================================================
// REPORTES → /reports
// ============================================================
export const reportesApi = {
  getCatalog: () =>
    apiFetch(`${API_URL}/reports/catalog`, { headers: getHeaders() }),

  getHistory: (companyId, limit = 12) =>
    apiFetch(`${API_URL}/reports?company_id=${companyId}&limit=${limit}`, { headers: getHeaders() }),

  getById: (id) =>
    apiFetch(`${API_URL}/reports/${id}`, { headers: getHeaders() }),

  getStats: (companyId, filters = {}) => {
    const params = new URLSearchParams()
    params.set('company_id', companyId)
    if (filters.date_from) params.set('date_from', filters.date_from)
    if (filters.date_to) params.set('date_to', filters.date_to)
    if (filters.customer_id) params.set('customer_id', filters.customer_id)
    if (filters.branch_id) params.set('branch_id', filters.branch_id)
    return apiFetch(`${API_URL}/reports/stats?${params.toString()}`, { headers: getHeaders() })
  },

  generate: (data) =>
    apiFetch(`${API_URL}/reports/generate`, {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  downloadUrl: (id, format) => {
    const params = new URLSearchParams()
    if (format) params.set('format', format)
    return `${API_URL}/reports/${id}/download${params.toString() ? `?${params.toString()}` : ''}`
  }
}

// ============================================================
// CONFIGURACIÓN → /settings
// ============================================================
export const configuracionApi = {
  getPreferences: (companyId) => {
    const params = new URLSearchParams()
    if (companyId) params.set('company_id', companyId)
    return apiFetch(`${API_URL}/settings/preferences${params.toString() ? `?${params.toString()}` : ''}`, {
      headers: getHeaders()
    })
  },

  updatePreferences: (data) =>
    apiFetch(`${API_URL}/settings/preferences`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  downloadBackupUrl: (companyId) =>
    `${API_URL}/settings/company-backup?company_id=${companyId}`
}

// ============================================================
// USUARIOS → /users
// ============================================================
export const usuariosApi = {
  getAll: () =>
    apiFetch(`${API_URL}/users`, { headers: getHeaders() }),

  getById: (id) =>
    apiFetch(`${API_URL}/users/${id}`, { headers: getHeaders() }),

  update: (id, data) =>
    apiFetch(`${API_URL}/users/${id}`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify(data)
    }),

  assignRole: (userId, roleId) =>
    apiFetch(`${API_URL}/users/${userId}/role`, {
      method: 'PUT',
      headers: getHeaders(),
      body: JSON.stringify({ role_id: roleId })
    }),

  toggle: (userId) =>
    apiFetch(`${API_URL}/users/${userId}/toggle`, {
      method: 'PUT',
      headers: getHeaders()
    }),

  getRoles: () =>
    apiFetch(`${API_URL}/roles`, { headers: getHeaders() })
}


