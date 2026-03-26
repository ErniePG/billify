import { useEffect, useMemo, useState } from 'react'
import {
  BarChart3,
  Building2,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  TrendingUp,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

import ReportModal from '../../components/reportes/ReportModal'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { empresasApi } from '../../hooks/useApi'
import { useAuthStore } from '../../store/authStore'
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters'
import {
  formatReportFormatLabel,
  formatReportSummaryLabel,
  getReportById,
  getReportCatalog,
  getReportDownloadUrl,
  getReportHistory,
  getReportStats,
} from '../../services/reportService'

const emptyStats = {
  total_reports_generated: 0,
  reports_this_month: 0,
  sales_total: 0,
  total_collected: 0,
  outstanding_balance: 0,
  tax_total: 0,
  last_generated_at: null,
}

export default function ReportesPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()
  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [catalog, setCatalog] = useState([])
  const [history, setHistory] = useState([])
  const [stats, setStats] = useState(emptyStats)
  const [previewData, setPreviewData] = useState(null)
  const [dateFrom, setDateFrom] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0])
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0])
  const [isLoading, setIsLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [defaultType, setDefaultType] = useState('ventas')
  const { companySettings } = useCompanySettings(selectedCompanyId)
  const currency = companySettings.currency

  useEffect(() => {
    const loadBase = async () => {
      try {
        const [companiesResult, catalogResult] = await Promise.all([
          empresasApi.getAll(),
          getReportCatalog(),
        ])

        if (companiesResult.success) {
          const nextCompanies = companiesResult.data || []
          setCompanies(nextCompanies)
          const defaultCompanyId =
            nextCompanies.find((company) => company.id === user?.company_id)?.id ||
            nextCompanies[0]?.id ||
            null
          setSelectedCompanyId(defaultCompanyId)
        }

        if (catalogResult.success) {
          setCatalog(catalogResult.data || [])
        }
      } catch (error) {
        console.error('Error loading reports module:', error)
        toast.error('Error al cargar reportes')
      }
    }

    loadBase()
  }, [user])

  useEffect(() => {
    if (!selectedCompanyId) return

    const loadOverview = async () => {
      setIsLoading(true)
      try {
        const [statsResult, historyResult] = await Promise.all([
          getReportStats(selectedCompanyId, { date_from: dateFrom, date_to: dateTo }),
          getReportHistory(selectedCompanyId, 12),
        ])

        if (!statsResult.success) throw new Error(statsResult.error || 'Error loading stats')
        if (!historyResult.success) throw new Error(historyResult.error || 'Error loading history')

        setStats({ ...emptyStats, ...(statsResult.data || {}) })
        setHistory(historyResult.data || [])
      } catch (error) {
        console.error('Error loading report overview:', error)
        toast.error(error.message || 'Error al cargar el resumen de reportes')
      } finally {
        setIsLoading(false)
      }
    }

    loadOverview()
  }, [selectedCompanyId, dateFrom, dateTo])

  const statCards = useMemo(
    () => [
      { label: 'Reportes generados', value: stats.total_reports_generated, icon: FileText, color: 'bg-primary-500' },
      { label: 'Este mes', value: stats.reports_this_month, icon: Calendar, color: 'bg-accent-light' },
      { label: 'Ventas del periodo', value: formatCurrency(stats.sales_total, currency), icon: TrendingUp, color: 'bg-dark-light' },
      { label: 'Cobrado', value: formatCurrency(stats.total_collected, currency), icon: Download, color: 'bg-green-500' },
      { label: 'Pendiente', value: formatCurrency(stats.outstanding_balance, currency), icon: BarChart3, color: 'bg-yellow-500' },
      { label: 'ITBIS', value: formatCurrency(stats.tax_total, currency), icon: FileSpreadsheet, color: 'bg-blue-500' },
    ],
    [currency, stats]
  )

  const previewRows = previewData?.preview || previewData?.payload?.rows || []
  const previewColumns = previewData?.columns || previewData?.payload?.columns || []
  const previewSummary = previewData?.summary || previewData?.report?.summary || previewData?.summary || {}

  const formatSummaryValue = (key, value) => {
    if (typeof value === 'number') {
      const countLike = ['count', 'invoices', 'customers', 'documents', 'products', 'payments', 'month']
      const moneyLike = ['balance', 'tax', 'billed', 'collected', 'revenue', 'gross', 'base', 'average']

      if (countLike.some((token) => key.includes(token))) {
        return value.toLocaleString('es-DO')
      }

      if (key.includes('total') || moneyLike.some((token) => key.includes(token))) {
        return formatCurrency(value, currency)
      }
      return value.toLocaleString('es-DO')
    }

    return String(value)
  }

  const refreshOverview = async () => {
    if (!selectedCompanyId) return
    const [statsResult, historyResult] = await Promise.all([
      getReportStats(selectedCompanyId, { date_from: dateFrom, date_to: dateTo }),
      getReportHistory(selectedCompanyId, 12),
    ])

    if (statsResult.success) setStats({ ...emptyStats, ...(statsResult.data || {}) })
    if (historyResult.success) setHistory(historyResult.data || [])
  }

  const handleOpenModal = (reportType = 'ventas') => {
    if (!selectedCompanyId) {
      toast.error('Selecciona una empresa primero')
      return
    }

    setDefaultType(reportType)
    setIsModalOpen(true)
  }

  const handleReportSuccess = async (payload) => {
    setPreviewData(payload)
    setIsModalOpen(false)
    await refreshOverview()
  }

  const handleSelectHistory = async (reportId) => {
    try {
      const result = await getReportById(reportId)
      if (!result.success) throw new Error(result.error || 'Error al cargar el reporte')
      setPreviewData(result.data)
    } catch (error) {
      console.error('Error loading report detail:', error)
      toast.error(error.message || 'Error al cargar el reporte')
    }
  }

  const handleDownload = async (reportId, format) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(getReportDownloadUrl(reportId, format), {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Error downloading report')
      }

      const disposition = response.headers.get('Content-Disposition') || ''
      const fileNameMatch = disposition.match(/filename="?([^"]+)"?/)
      const fileName = fileNameMatch?.[1] || `billify_report.${format === 'excel' ? 'xlsx' : format || 'pdf'}`
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Error downloading report:', error)
      toast.error(error.message || 'Error al descargar el reporte')
    }
  }

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="flex flex-col justify-between gap-4 pt-4 lg:flex-row lg:items-center">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Reportes</h1>
            <p className="mt-2 text-dark-light">Genera reportes administrativos, fiscales y de seguimiento.</p>
          </div>
          <button
            onClick={() => handleOpenModal()}
            disabled={!selectedCompanyId}
            className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT shadow-lg transition hover:bg-primary-600 hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
          >
            <Plus className="h-5 w-5" />
            <span>Nuevo reporte</span>
          </button>
        </div>
      </div>

      {companies.length === 0 && (
        <div className="rounded-3xl border-2 border-primary-500/20 bg-white p-8 shadow-md">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <p className="inline-flex rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-primary-700">
                Primer paso
              </p>
              <h2 className="mt-4 text-2xl font-black text-dark-DEFAULT">Necesitas una empresa para generar reportes</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-dark-light">
                Crea tu empresa primero y luego podrás generar reportes de ventas, ingresos, clientes, productos e ITBIS.
              </p>
            </div>
            <div className="rounded-2xl border border-primary-500/15 bg-primary-50 p-5">
              <button
                onClick={() => navigate('/app/empresas')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
              >
                <Building2 className="h-5 w-5" />
                <span>Crear mi empresa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-4 shadow-md">
        <div className="grid gap-4 lg:grid-cols-[1fr_180px_180px]">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary-500" />
            <select
              value={selectedCompanyId || ''}
              onChange={(event) => setSelectedCompanyId(event.target.value ? Number(event.target.value) : null)}
              className="flex-1 rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {companies.length === 0 && <option value="">Sin empresas disponibles</option>}
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.legal_name}
                </option>
              ))}
            </select>
          </div>
          <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
          <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {statCards.map((stat) => (
          <div key={stat.label} className="flex items-center gap-4 rounded-xl border-2 border-primary-500/20 bg-white p-4 shadow-md">
            <div className={`${stat.color} rounded-xl p-3`}>
              <stat.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-dark-light">{stat.label}</p>
              <p className="text-xl font-bold text-dark-DEFAULT">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-dark-DEFAULT">Catálogo de reportes</h2>
              <p className="mt-1 text-sm text-dark-light">Selecciona el tipo y genera un snapshot descargable.</p>
            </div>
            {isLoading && <Loader2 className="h-5 w-5 animate-spin text-primary-500" />}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {catalog.map((item) => (
              <button key={item.report_type} onClick={() => handleOpenModal(item.report_type)} className="rounded-2xl border-2 border-primary-500/15 bg-primary-50 p-5 text-left transition hover:border-primary-500 hover:shadow-md">
                <div className="mb-3 inline-flex rounded-xl bg-primary-500 p-3 text-dark-DEFAULT">
                  <FileText className="h-5 w-5" />
                </div>
                <p className="text-lg font-bold text-dark-DEFAULT">{item.label}</p>
                <p className="mt-2 text-sm text-dark-light">{item.description}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {item.formats.map((format) => (
                    <span key={format} className="rounded-full border border-primary-300 bg-white px-3 py-1 text-xs font-bold text-primary-700">
                      {formatReportFormatLabel(format)}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
          <div className="mb-4">
            <h2 className="text-lg font-bold text-dark-DEFAULT">Último preview</h2>
            <p className="mt-1 text-sm text-dark-light">Consulta resumen y primeras filas del reporte seleccionado.</p>
          </div>

          {!previewData ? (
            <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-10 text-center">
              <BarChart3 className="mx-auto mb-4 h-12 w-12 text-dark-light opacity-60" />
              <p className="font-semibold text-dark-DEFAULT">Todavía no has seleccionado un reporte</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-primary-500/15 bg-primary-50 p-4">
                <p className="text-lg font-bold text-dark-DEFAULT">{previewData?.report?.report_name || previewData?.report_name || 'Preview de reporte'}</p>
                <p className="mt-1 text-sm text-dark-light">Creado: {formatDateTime(previewData?.report?.created_at || previewData?.created_at || new Date().toISOString())}</p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {Object.entries(previewSummary || {}).filter(([, value]) => !Array.isArray(value)).slice(0, 6).map(([key, value]) => (
                  <div key={key} className="rounded-xl border border-primary-500/20 bg-white p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">{formatReportSummaryLabel(key)}</p>
                    <p className="mt-1 font-bold text-dark-DEFAULT">{formatSummaryValue(key, value)}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-hidden rounded-2xl border border-primary-500/15">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead className="bg-primary-500 text-dark-DEFAULT">
                      <tr>
                        {previewColumns.slice(0, 5).map((column) => (
                          <th key={column.key} className="px-4 py-3 text-left font-bold">{column.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-200 bg-white">
                      {previewRows.slice(0, 6).map((row, index) => (
                        <tr key={`${row.id || index}`}>
                          {previewColumns.slice(0, 5).map((column) => (
                            <td key={column.key} className="px-4 py-3 text-dark-DEFAULT">{row[column.key] ?? '-'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-dark-DEFAULT">Historial</h2>
            <p className="mt-1 text-sm text-dark-light">Snapshots guardados por empresa y listos para descargar.</p>
          </div>
          {stats.last_generated_at && (
            <p className="text-sm font-semibold text-dark-light">Último: {formatDateTime(stats.last_generated_at)}</p>
          )}
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-10 text-center">
            <FileSpreadsheet className="mx-auto mb-4 h-12 w-12 text-dark-light opacity-60" />
            <p className="font-semibold text-dark-DEFAULT">Aún no tienes reportes guardados</p>
          </div>
        ) : (
          <div className="space-y-3">
            {history.map((report) => (
              <div key={report.id || report.file_name} className="flex flex-col gap-4 rounded-2xl border-2 border-primary-500/15 bg-primary-50 p-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <p className="font-bold text-dark-DEFAULT">{report.report_name || report.report_type}</p>
                  <p className="mt-1 text-sm text-dark-light">
                    {formatReportFormatLabel(report.format)} - {report.row_count || 0} fila(s) - {formatDateTime(report.created_at)}
                  </p>
                  <p className="mt-1 text-sm text-dark-light">
                    Período: {report.period_start ? formatDate(report.period_start) : 'Sin inicio'} - {report.period_end ? formatDate(report.period_end) : 'Sin cierre'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button onClick={() => handleSelectHistory(report.id)} className="rounded-xl border-2 border-secondary-300 px-4 py-2 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT">
                    Ver
                  </button>
                  {report.id && (
                    <button onClick={() => handleDownload(report.id, report.format)} className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT transition hover:bg-primary-600">
                      <Download className="h-4 w-4" />
                      <span>Descargar</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isModalOpen && (
        <ReportModal
          companyId={selectedCompanyId}
          catalog={catalog}
          defaultType={defaultType}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleReportSuccess}
        />
      )}
    </div>
  )
}
