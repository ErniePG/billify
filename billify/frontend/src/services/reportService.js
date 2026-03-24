/**
 * Servicio de reportes del frontend.
 * Mantiene compatibilidad y centraliza helpers del modulo.
 */

import { reportesApi } from '../hooks/useApi'

export const REPORT_TYPES = [
  { value: 'ventas', label: 'Sales Report' },
  { value: 'ingresos', label: 'Income Report' },
  { value: 'clientes', label: 'Customer Report' },
  { value: 'productos', label: 'Product Report' },
  { value: 'itbis', label: 'Tax Report' },
  { value: '607', label: 'Fiscal 607 Report' },
]

export const REPORT_FORMATS = [
  { value: 'pdf', label: 'PDF' },
  { value: 'csv', label: 'CSV' },
  { value: 'txt', label: 'TXT' },
]

export const getReportCatalog = () => reportesApi.getCatalog()

export const getReportHistory = (companyId, limit = 12) => reportesApi.getHistory(companyId, limit)

export const getReportById = (id) => reportesApi.getById(id)

export const getReportStats = (companyId, filters = {}) => reportesApi.getStats(companyId, filters)

export const generateReport = (data) => reportesApi.generate(data)

export const getReportDownloadUrl = (reportId, format) => reportesApi.downloadUrl(reportId, format)
