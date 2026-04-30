/**
 * Servicio de reportes del frontend.
 * Mantiene compatibilidad y traduce a español todo lo visible para el usuario.
 */

import { reportesApi } from '../hooks/useApi'

const LOCAL_REPORT_ID_PREFIX = 'local-report:'
const LOCAL_REPORTS_STORAGE_PREFIX = 'billify:reports:session'

export const REPORT_TYPE_CONFIG = {
  ventas: {
    label: 'Reporte de ventas',
    description: 'Analiza facturas emitidas, cobros y balances pendientes por periodo.',
    formats: ['pdf', 'excel', 'csv'],
    supports_customer_filter: true,
    supports_branch_filter: true,
  },
  ingresos: {
    label: 'Reporte de ingresos',
    description: 'Resume pagos cobrados por fecha y metodo de pago.',
    formats: ['pdf', 'excel', 'csv'],
    supports_customer_filter: true,
    supports_branch_filter: false,
  },
  clientes: {
    label: 'Reporte de clientes',
    description: 'Muestra facturacion, cobros y saldo pendiente por cliente.',
    formats: ['pdf', 'excel', 'csv'],
    supports_customer_filter: true,
    supports_branch_filter: false,
  },
  productos: {
    label: 'Reporte de productos',
    description: 'Detalla ingresos, ITBIS y cantidades vendidas por producto o servicio.',
    formats: ['pdf', 'excel', 'csv'],
    supports_customer_filter: false,
    supports_branch_filter: true,
  },
  itbis: {
    label: 'Reporte de impuestos',
    description: 'Resume base gravada, exenciones, ITBIS y retenciones por factura.',
    formats: ['pdf', 'excel', 'csv'],
    supports_customer_filter: true,
    supports_branch_filter: true,
  },
  607: {
    label: 'Reporte fiscal 607',
    description: 'Genera un extracto fiscal de ventas listo para revision mensual.',
    formats: ['pdf', 'excel', 'csv', 'txt'],
    supports_customer_filter: true,
    supports_branch_filter: true,
  },
}

export const REPORT_FORMAT_LABELS = {
  pdf: 'PDF',
  excel: 'Excel (.xlsx)',
  csv: 'CSV',
  txt: 'TXT',
}

export const REPORT_SUMMARY_LABELS = {
  total_invoices: 'Total de facturas',
  total_billed: 'Total facturado',
  total_collected: 'Total cobrado',
  total_pending: 'Total pendiente',
  total_tax: 'ITBIS total',
  summary_currency: 'Moneda resumen',
  total_payments: 'Total de pagos',
  average_payment: 'Pago promedio',
  methods_breakdown: 'Desglose por metodo',
  total_customers: 'Total de clientes',
  pending_balance: 'Balance pendiente',
  total_products: 'Total de productos',
  total_quantity: 'Cantidad total',
  total_revenue: 'Ingresos totales',
  taxable_base: 'Base imponible',
  exempt_total: 'Total exento',
  total_retained: 'Retenido total',
  gross_total: 'Monto bruto',
  net_total: 'Total neto',
  total_documents: 'Total de documentos',
  count: 'Cantidad',
  label: 'Descripcion',
  percentage: 'Porcentaje',
  payment_method: 'Metodo de pago',
}

export const REPORT_COLUMN_LABELS = {
  invoice_number: 'Factura',
  issue_date: 'Fecha de emision',
  due_date: 'Fecha de vencimiento',
  customer_name: 'Cliente',
  customer_id_number: 'Identificacion',
  branch_name: 'Sucursal',
  status: 'Estado',
  currency: 'Moneda',
  base_currency: 'Moneda base',
  exchange_rate: 'Tasa',
  subtotal: 'Subtotal',
  taxable_subtotal: 'Base gravada',
  exempt_subtotal: 'Monto exento',
  tax_amount: 'ITBIS',
  retention_rate: 'Retencion %',
  retention_amount: 'Retencion',
  gross_total: 'Total bruto',
  total: 'Total',
  subtotal_base: 'Subtotal (base)',
  taxable_subtotal_base: 'Base gravada (base)',
  exempt_subtotal_base: 'Exento (base)',
  tax_amount_base: 'ITBIS (base)',
  retention_amount_base: 'Retencion (base)',
  gross_total_base: 'Bruto (base)',
  total_base: 'Total (base)',
  total_paid: 'Cobrado',
  total_paid_base: 'Cobrado (base)',
  pending_balance: 'Pendiente',
  pending_balance_base: 'Pendiente (base)',
  payment_date: 'Fecha de pago',
  payment_method: 'Metodo',
  payment_reference: 'Referencia',
  amount: 'Monto',
  amount_base: 'Monto (base)',
  product_code: 'Codigo',
  product_name: 'Producto',
  quantity: 'Cantidad',
}

export const REPORT_TYPES = Object.entries(REPORT_TYPE_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
}))

export const STATIC_REPORT_CATALOG = Object.entries(REPORT_TYPE_CONFIG).map(([report_type, config]) => ({
  report_type,
  ...config,
}))

export const REPORT_FORMATS = Object.entries(REPORT_FORMAT_LABELS).map(([value, label]) => ({
  value,
  label,
}))

export const formatReportTypeLabel = (reportType) =>
  REPORT_TYPE_CONFIG[reportType]?.label || reportType || 'Reporte'

export const formatReportTypeDescription = (reportType, fallback = '') =>
  REPORT_TYPE_CONFIG[reportType]?.description || fallback

export const formatReportFormatLabel = (format) =>
  REPORT_FORMAT_LABELS[String(format || '').toLowerCase()] || String(format || '').toUpperCase()

export const formatReportSummaryLabel = (key) =>
  REPORT_SUMMARY_LABELS[key] || key?.replaceAll('_', ' ') || ''

export const isLocalReportId = (reportId) =>
  String(reportId || '').startsWith(LOCAL_REPORT_ID_PREFIX)

export const translateReportColumns = (columns = []) =>
  columns.map((column) => ({
    ...column,
    label: REPORT_COLUMN_LABELS[column.key] || column.label,
  }))

const getSessionStorage = () => {
  if (typeof window === 'undefined') return null

  try {
    return window.sessionStorage
  } catch (error) {
    console.warn('No se pudo acceder a sessionStorage para reportes:', error)
    return null
  }
}

const buildLocalHistoryKey = (companyId) => `${LOCAL_REPORTS_STORAGE_PREFIX}:${companyId}`

const safeParseJson = (value, fallback) => {
  if (!value) return fallback

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const sortReportsByCreatedAt = (left, right) =>
  new Date(right?.created_at || 0).getTime() - new Date(left?.created_at || 0).getTime()

const normalizeCatalogItem = (item) => {
  const baseConfig = REPORT_TYPE_CONFIG[item?.report_type] || {}

  return {
    report_type: item?.report_type,
    label: formatReportTypeLabel(item?.report_type),
    description: formatReportTypeDescription(item?.report_type, item?.description || baseConfig.description || ''),
    formats: item?.formats?.length ? item.formats : baseConfig.formats || ['pdf'],
    supports_customer_filter:
      item?.supports_customer_filter ?? baseConfig.supports_customer_filter ?? false,
    supports_branch_filter:
      item?.supports_branch_filter ?? baseConfig.supports_branch_filter ?? false,
  }
}

const translateReportCatalogItem = (item) => ({
  ...normalizeCatalogItem(item),
})

const translateReportRecord = (report) => {
  if (!report) return report

  return {
    ...report,
    report_name: formatReportTypeLabel(report.report_type),
    format_label: formatReportFormatLabel(report.format),
    is_local_only: Boolean(report.is_local_only),
    payload: report.payload
      ? {
          ...report.payload,
          columns: translateReportColumns(report.payload.columns || []),
        }
      : report.payload,
  }
}

const translateReportDetail = (data) => {
  if (!data) return data

  return {
    ...data,
    report_name: formatReportTypeLabel(data.report_type) || data.report_name,
    report: data.report ? translateReportRecord(data.report) : data.report,
    columns: translateReportColumns(data.columns || []),
    payload: data.payload
      ? {
          ...data.payload,
          columns: translateReportColumns(data.payload.columns || []),
        }
      : data.payload,
  }
}

const buildLocalReportRecord = (detail) => {
  const report = detail?.report || {}

  return translateReportRecord({
    id: report.id || `${LOCAL_REPORT_ID_PREFIX}${Date.now()}`,
    company_id: report.company_id ?? detail.company_id,
    report_type: report.report_type ?? detail.report_type,
    report_name: report.report_name ?? detail.report_name,
    format: report.format ?? detail.format ?? 'pdf',
    period_start: report.period_start ?? detail.period_start ?? null,
    period_end: report.period_end ?? detail.period_end ?? null,
    row_count: report.row_count ?? detail.preview?.length ?? detail.payload?.rows?.length ?? 0,
    created_at: report.created_at ?? detail.created_at ?? new Date().toISOString(),
    summary: report.summary ?? detail.summary ?? {},
    payload: report.payload ?? detail.payload ?? {
      columns: detail.columns || [],
      rows: detail.preview || [],
    },
    is_local_only: true,
  })
}

const persistLocalReportSnapshot = (detail) => {
  const storage = getSessionStorage()
  const companyId = detail?.report?.company_id ?? detail?.company_id
  if (!storage || !companyId) return

  const key = buildLocalHistoryKey(companyId)
  const storedReports = safeParseJson(storage.getItem(key), [])
  const localRecord = buildLocalReportRecord(detail)
  const localDetail = translateReportDetail({
    ...detail,
    report: {
      ...localRecord,
      summary: detail?.report?.summary ?? detail?.summary ?? {},
      payload: detail?.report?.payload ?? detail?.payload ?? {
        columns: detail?.columns || [],
        rows: detail?.preview || [],
      },
    },
    company_id: companyId,
    report_type: localRecord.report_type,
    report_name: localRecord.report_name,
    format: localRecord.format,
    created_at: localRecord.created_at,
  })

  const mergedReports = [localDetail, ...storedReports.filter((item) => item?.report?.id !== localDetail?.report?.id)]
    .sort((left, right) => sortReportsByCreatedAt(left?.report, right?.report))
    .slice(0, 20)

  storage.setItem(key, JSON.stringify(mergedReports))
}

const getLocalReportDetails = () => {
  const storage = getSessionStorage()
  if (!storage) return []

  const details = []
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index)
    if (!key?.startsWith(LOCAL_REPORTS_STORAGE_PREFIX)) continue

    details.push(...safeParseJson(storage.getItem(key), []))
  }

  return details
}

const getLocalReportHistory = (companyId, limit = 12) => {
  const storage = getSessionStorage()
  if (!storage || !companyId) return []

  return safeParseJson(storage.getItem(buildLocalHistoryKey(companyId)), [])
    .map((detail) => buildLocalReportRecord(detail))
    .sort(sortReportsByCreatedAt)
    .slice(0, limit)
}

const getLocalReportById = (reportId) => {
  const reportIdText = String(reportId || '')
  if (!reportIdText) return null

  const detail = getLocalReportDetails().find((item) => String(item?.report?.id || '') === reportIdText)
  return detail ? translateReportDetail(detail) : null
}

const mergeReportHistory = (remoteHistory, localHistory, limit) => {
  const merged = new Map()

  ;[...localHistory, ...remoteHistory].forEach((report) => {
    if (!report?.id) return
    merged.set(String(report.id), report)
  })

  return Array.from(merged.values())
    .sort(sortReportsByCreatedAt)
    .slice(0, limit)
}

export const getReportCatalog = async () => {
  const result = await reportesApi.getCatalog()
  const fallbackCatalog = STATIC_REPORT_CATALOG.map(translateReportCatalogItem)

  if (!result.success) {
    return {
      success: true,
      data: fallbackCatalog,
      fallback: true,
      error: result.error,
    }
  }

  return {
    ...result,
    data: result.data?.length
      ? result.data.map(translateReportCatalogItem)
      : fallbackCatalog,
  }
}

export const getReportHistory = async (companyId, limit = 12) => {
  const localHistory = getLocalReportHistory(companyId, limit)
  const result = await reportesApi.getHistory(companyId, limit)
  if (!result.success) {
    if (localHistory.length) {
      return {
        success: true,
        data: localHistory,
        fallback: true,
        error: result.error,
      }
    }

    return result
  }

  return {
    ...result,
    data: mergeReportHistory((result.data || []).map(translateReportRecord), localHistory, limit),
  }
}

export const getReportById = async (id) => {
  const localReport = getLocalReportById(id)
  if (isLocalReportId(id) && localReport) {
    return {
      success: true,
      data: localReport,
    }
  }

  const result = await reportesApi.getById(id)
  if (!result.success) {
    if (localReport) {
      return {
        success: true,
        data: localReport,
        fallback: true,
        error: result.error,
      }
    }

    return result
  }

  return {
    ...result,
    data: translateReportDetail(result.data),
  }
}

export const getReportStats = (companyId, filters = {}) => reportesApi.getStats(companyId, filters)

export const generateReport = async (data) => {
  const result = await reportesApi.generate(data)
  if (!result.success) return result

  const translatedData = translateReportDetail(result.data)
  persistLocalReportSnapshot(translatedData)

  return {
    ...result,
    data: translatedData,
  }
}

export const getReportDownloadUrl = (reportId, format) => reportesApi.downloadUrl(reportId, format)
