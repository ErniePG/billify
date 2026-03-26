/**
 * Servicio de reportes del frontend.
 * Mantiene compatibilidad y traduce a español todo lo visible para el usuario.
 */

import { reportesApi } from '../hooks/useApi'

export const REPORT_TYPE_CONFIG = {
  ventas: {
    label: 'Reporte de ventas',
    description: 'Analiza facturas emitidas, cobros y balances pendientes por periodo.',
  },
  ingresos: {
    label: 'Reporte de ingresos',
    description: 'Resume pagos cobrados por fecha y método de pago.',
  },
  clientes: {
    label: 'Reporte de clientes',
    description: 'Muestra facturación, cobros y saldo pendiente por cliente.',
  },
  productos: {
    label: 'Reporte de productos',
    description: 'Detalla ingresos, ITBIS y cantidades vendidas por producto o servicio.',
  },
  itbis: {
    label: 'Reporte de ITBIS',
    description: 'Resume base imponible, ITBIS y total facturado por comprobante.',
  },
  607: {
    label: 'Reporte fiscal 607',
    description: 'Genera un extracto fiscal de ventas listo para revisión mensual.',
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
  total_payments: 'Total de pagos',
  average_payment: 'Pago promedio',
  methods_breakdown: 'Desglose por método',
  total_customers: 'Total de clientes',
  pending_balance: 'Balance pendiente',
  total_products: 'Total de productos',
  total_quantity: 'Cantidad total',
  total_revenue: 'Ingresos totales',
  taxable_base: 'Base imponible',
  gross_total: 'Monto bruto',
  total_documents: 'Total de documentos',
  count: 'Cantidad',
  label: 'Descripción',
  percentage: 'Porcentaje',
  payment_method: 'Método de pago',
}

export const REPORT_COLUMN_LABELS = {
  invoice_number: 'Factura',
  issue_date: 'Fecha de emisión',
  due_date: 'Fecha de vencimiento',
  customer_name: 'Cliente',
  customer_id_number: 'Identificación',
  branch_name: 'Sucursal',
  status: 'Estado',
  subtotal: 'Subtotal',
  tax_amount: 'ITBIS',
  total: 'Total',
  total_paid: 'Cobrado',
  pending_balance: 'Pendiente',
  payment_date: 'Fecha de pago',
  payment_method: 'Método',
  payment_reference: 'Referencia',
  amount: 'Monto',
  product_code: 'Código',
  product_name: 'Producto',
  quantity: 'Cantidad',
}

export const REPORT_TYPES = Object.entries(REPORT_TYPE_CONFIG).map(([value, config]) => ({
  value,
  label: config.label,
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

export const translateReportColumns = (columns = []) =>
  columns.map((column) => ({
    ...column,
    label: REPORT_COLUMN_LABELS[column.key] || column.label,
  }))

const translateReportCatalogItem = (item) => ({
  ...item,
  label: formatReportTypeLabel(item.report_type),
  description: formatReportTypeDescription(item.report_type, item.description),
})

const translateReportRecord = (report) => {
  if (!report) return report

  return {
    ...report,
    report_name: formatReportTypeLabel(report.report_type),
    format_label: formatReportFormatLabel(report.format),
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

export const getReportCatalog = async () => {
  const result = await reportesApi.getCatalog()
  if (!result.success) return result

  return {
    ...result,
    data: (result.data || []).map(translateReportCatalogItem),
  }
}

export const getReportHistory = async (companyId, limit = 12) => {
  const result = await reportesApi.getHistory(companyId, limit)
  if (!result.success) return result

  return {
    ...result,
    data: (result.data || []).map(translateReportRecord),
  }
}

export const getReportById = async (id) => {
  const result = await reportesApi.getById(id)
  if (!result.success) return result

  return {
    ...result,
    data: translateReportDetail(result.data),
  }
}

export const getReportStats = (companyId, filters = {}) => reportesApi.getStats(companyId, filters)

export const generateReport = async (data) => {
  const result = await reportesApi.generate(data)
  if (!result.success) return result

  return {
    ...result,
    data: translateReportDetail(result.data),
  }
}

export const getReportDownloadUrl = (reportId, format) => reportesApi.downloadUrl(reportId, format)
