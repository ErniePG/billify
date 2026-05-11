import { useEffect, useMemo, useState } from 'react'
import { Download, FileText, Loader2, Save, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { useReportFiltersQuery } from '../../hooks/useWorkspaceQueries'
import FieldLabel, { FieldHelpIcon } from '../ui/FieldLabel'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { formatReportFormatLabel, generateReport, getReportDownloadUrl } from '../../services/reportService'

const buildInitialForm = (defaultType) => {
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0]
  const today = now.toISOString().split('T')[0]

  return {
    report_type: defaultType || 'ventas',
    format: 'pdf',
    date_from: startOfMonth,
    date_to: today,
    customer_id: '',
    branch_id: '',
    auto_download: true,
  }
}

export default function ReportModal({ companyId, catalog, defaultType, onClose, onSuccess }) {
  const [formData, setFormData] = useState(buildInitialForm(defaultType))
  const [loading, setLoading] = useState(false)
  const {
    data: reportFilters,
    isLoading: isLoadingFilters,
    error: filtersError,
  } = useReportFiltersQuery(companyId, { enabled: Boolean(companyId) })
  const customers = reportFilters?.customers || []
  const branches = reportFilters?.branches || []

  useEffect(() => {
    setFormData(buildInitialForm(defaultType))
  }, [defaultType])

  useEffect(() => {
    if (!filtersError) return

    console.error('Error loading report filters:', filtersError)
    toast.error(filtersError.message || 'Error al cargar filtros del reporte')
  }, [filtersError])

  const selectedReport = useMemo(
    () => catalog.find((item) => item.report_type === formData.report_type) || null,
    [catalog, formData.report_type]
  )

  useEffect(() => {
    if (!selectedReport) return
    if (selectedReport.formats.includes(formData.format)) return

    setFormData((current) => ({
      ...current,
      format: selectedReport.formats[0] || 'pdf',
    }))
  }, [selectedReport, formData.format])

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target
    setFormData((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleDownload = async (reportId, format) => {
    const token = localStorage.getItem('token')
    const response = await fetch(getReportDownloadUrl(reportId, format), {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    if (!response.ok) {
      const data = await response.json()
      throw new Error(data.error || 'Error al descargar el reporte')
    }

    const disposition = response.headers.get('Content-Disposition') || ''
    const fileNameMatch = disposition.match(/filename="?([^"]+)"?/)
    const fileName = fileNameMatch?.[1] || `billify_report.${format === 'excel' ? 'xlsx' : format}`
    const blob = await response.blob()
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    window.URL.revokeObjectURL(url)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!companyId) {
      toast.error('Selecciona una empresa primero')
      return
    }

    if (!formData.date_from || !formData.date_to) {
      toast.error('Selecciona un rango de fechas')
      return
    }

    setLoading(true)
    try {
      const result = await generateReport({
        company_id: companyId,
        report_type: formData.report_type,
        format: formData.format,
        date_from: formData.date_from,
        date_to: formData.date_to,
        customer_id: formData.customer_id || undefined,
        branch_id: formData.branch_id || undefined,
      })

      if (!result.success) throw new Error(result.error || 'Error al generar el reporte')

      const report = result.data?.report

      if (formData.auto_download && report?.id) {
        await handleDownload(report.id, formData.format)
      }

      if (formData.auto_download && !report?.id) {
        toast('Reporte generado sin historial persistido. Ejecuta el SQL de reportes para habilitar descargas desde el backend.')
      }

      toast.success('Reporte generado correctamente')
      onSuccess(result.data)
    } catch (error) {
      console.error('Error generating report:', error)
      toast.error(error.message || 'Error al generar reporte')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6 text-dark-DEFAULT">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Generar reporte</h2>
              <p className="mt-1 text-sm font-medium">Crea un snapshot listo para descargar y consultar luego.</p>
            </div>
            <button onClick={onClose} className="rounded-lg p-2 transition hover:bg-black/10">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel help={FIELD_HELP.reportType}>Tipo de reporte</FieldLabel>
              <select name="report_type" value={formData.report_type} onChange={handleChange} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                {catalog.map((item) => (
                  <option key={item.report_type} value={item.report_type}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <FieldLabel help={FIELD_HELP.reportFormat}>Formato</FieldLabel>
              <select name="format" value={formData.format} onChange={handleChange} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                {(selectedReport?.formats || ['pdf']).map((format) => (
                  <option key={format} value={format}>
                    {formatReportFormatLabel(format)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {selectedReport && (
            <div className="rounded-2xl border-2 border-primary-500/20 bg-primary-50 p-4">
              <div className="flex items-start gap-3">
                <FileText className="mt-1 h-5 w-5 text-primary-500" />
                <div>
                  <p className="font-bold text-dark-DEFAULT">{selectedReport.label}</p>
                  <p className="mt-1 text-sm text-dark-light">{selectedReport.description}</p>
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel help={FIELD_HELP.dateFrom}>Fecha desde</FieldLabel>
              <input type="date" name="date_from" value={formData.date_from} onChange={handleChange} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <FieldLabel help={FIELD_HELP.dateTo}>Fecha hasta</FieldLabel>
              <input type="date" name="date_to" value={formData.date_to} onChange={handleChange} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <FieldLabel help={FIELD_HELP.customerFilter}>Cliente</FieldLabel>
              <select name="customer_id" value={formData.customer_id} onChange={handleChange} disabled={!selectedReport?.supports_customer_filter} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100">
                <option value="">Todos los clientes</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <FieldLabel help={FIELD_HELP.branchFilter}>Sucursal</FieldLabel>
              <select name="branch_id" value={formData.branch_id} onChange={handleChange} disabled={!selectedReport?.supports_branch_filter} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-secondary-100">
                <option value="">Todas las sucursales</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center justify-between rounded-xl border-2 border-primary-500/20 bg-primary-50 p-4">
            <div className="flex items-start gap-3">
              <Download className="mt-1 h-5 w-5 text-primary-500" />
              <div>
                <p className="inline-flex items-center gap-1.5 font-semibold text-dark-DEFAULT">
                  <span>Descargar al generar</span>
                  <FieldHelpIcon help={FIELD_HELP.autoDownload} />
                </p>
                <p className="text-sm text-dark-light">Si el reporte queda persistido, se descargará automáticamente.</p>
              </div>
            </div>
            <input type="checkbox" name="auto_download" checked={formData.auto_download} onChange={handleChange} className="h-5 w-5 accent-primary-500" />
          </label>

          <div className="flex items-center justify-end gap-3 border-t border-secondary-200 pt-4">
            <button type="button" onClick={onClose} className="rounded-xl border-2 border-secondary-300 px-5 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT">
              Cancelar
            </button>
            <button type="submit" disabled={loading || isLoadingFilters} className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50">
              {loading || isLoadingFilters ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
              <span>{loading ? 'Generando...' : isLoadingFilters ? 'Cargando filtros...' : 'Generar reporte'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
