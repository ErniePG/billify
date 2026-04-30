import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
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
import EmptyState from '../../components/ui/EmptyState'
import MetricCard from '../../components/ui/MetricCard'
import PageIntro from '../../components/ui/PageIntro'
import SurfaceCard from '../../components/ui/SurfaceCard'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import {
  fetchReportDetailQuery,
  invalidateReportWorkspace,
  useReportsCatalogQuery,
  useReportsOverviewQuery,
} from '../../hooks/useWorkspaceQueries'
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters'
import {
  formatReportFormatLabel,
  formatReportSummaryLabel,
  getReportDownloadUrl,
  isLocalReportId,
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

const createMonthStart = () => {
  const date = new Date()
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().split('T')[0]
}

const todayISO = () => new Date().toISOString().split('T')[0]

export default function ReportesPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const {
    companies,
    activeCompanyId: selectedCompanyId,
  } = useCompanyScope()

  const [previewData, setPreviewData] = useState(null)
  const [dateFrom, setDateFrom] = useState(createMonthStart())
  const [dateTo, setDateTo] = useState(todayISO())
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [defaultType, setDefaultType] = useState('ventas')
  const { companySettings } = useCompanySettings(selectedCompanyId)
  const {
    data: catalog = [],
    error: catalogError,
  } = useReportsCatalogQuery()
  const {
    data: reportsOverview,
    isLoading,
    isFetching,
    error: overviewError,
  } = useReportsOverviewQuery(selectedCompanyId, {
    date_from: dateFrom,
    date_to: dateTo,
  })
  const stats = useMemo(
    () => ({ ...emptyStats, ...(reportsOverview?.stats || {}) }),
    [reportsOverview?.stats]
  )
  const currency = stats.summary_currency || companySettings.currency
  const history = reportsOverview?.history || []

  useEffect(() => {
    if (!catalogError) return

    console.error('Error loading reports catalog:', catalogError)
    toast.error(catalogError.message || 'Error al cargar reportes')
  }, [catalogError])

  useEffect(() => {
    if (!overviewError) return

    console.error('Error loading report overview:', overviewError)
    toast.error(overviewError.message || 'Error al cargar el resumen de reportes')
  }, [overviewError])

  const statCards = useMemo(
    () => [
      {
        label: 'Reportes generados',
        value: stats.total_reports_generated,
        helper: 'Snapshots guardados y listos para re-descargar.',
        icon: FileText,
        tone: 'primary',
      },
      {
        label: 'Este mes',
        value: stats.reports_this_month,
        helper: 'Actividad reciente del módulo de reportes.',
        icon: Calendar,
        tone: 'dark',
      },
      {
        label: 'Ventas del periodo',
        value: formatCurrency(stats.sales_total, currency),
        helper: 'Vista rápida del volumen comercial consultado.',
        icon: TrendingUp,
        tone: 'success',
      },
      {
        label: 'Cobrado',
        value: formatCurrency(stats.total_collected, currency),
        helper: 'Cobros resumidos para el rango seleccionado.',
        icon: Download,
        tone: 'info',
      },
      {
        label: 'Pendiente',
        value: formatCurrency(stats.outstanding_balance, currency),
        helper: 'Balance abierto por cobrar durante el periodo.',
        icon: BarChart3,
        tone: 'warning',
      },
      {
        label: 'ITBIS',
        value: formatCurrency(stats.tax_total, currency),
        helper: 'Carga fiscal visible para revisión rápida.',
        icon: FileSpreadsheet,
        tone: 'danger',
      },
    ],
    [currency, stats]
  )

  const previewRows = previewData?.preview || previewData?.payload?.rows || []
  const previewColumns = previewData?.columns || previewData?.payload?.columns || []
  const previewSummary = previewData?.summary || previewData?.report?.summary || {}
  const previewSummaryCurrency = previewSummary.summary_currency || currency

  const formatSummaryValue = (key, value) => {
    if (typeof value === 'number') {
      const countLike = ['count', 'invoices', 'customers', 'documents', 'products', 'payments', 'month']
      const moneyLike = ['balance', 'tax', 'billed', 'collected', 'revenue', 'gross', 'base', 'average']

      if (countLike.some((token) => key.includes(token))) return value.toLocaleString('es-DO')
      if (key.includes('total') || moneyLike.some((token) => key.includes(token))) return formatCurrency(value, previewSummaryCurrency)
      return value.toLocaleString('es-DO')
    }

    return String(value)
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
    await invalidateReportWorkspace(queryClient, selectedCompanyId)
  }

  const handleSelectHistory = async (reportId) => {
    try {
      const reportDetail = await fetchReportDetailQuery(queryClient, reportId)
      setPreviewData(reportDetail)
    } catch (error) {
      console.error('Error loading report detail:', error)
      toast.error(error.message || 'Error al cargar el reporte')
    }
  }

  const handleDownload = async (reportId, format) => {
    if (isLocalReportId(reportId)) {
      toast('Este reporte vive solo en la sesión actual. Vuélvelo a generar si necesitas descargarlo de nuevo.')
      return
    }

    try {
      const token = localStorage.getItem('token')
      const response = await fetch(getReportDownloadUrl(reportId, format), {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Error al descargar el reporte')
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

  const applyPreset = (preset) => {
    const now = new Date()

    if (preset === 'month') {
      setDateFrom(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0])
      setDateTo(todayISO())
      return
    }

    if (preset === '30d') {
      const start = new Date(now)
      start.setDate(now.getDate() - 29)
      setDateFrom(start.toISOString().split('T')[0])
      setDateTo(todayISO())
      return
    }

    if (preset === 'year') {
      setDateFrom(new Date(now.getFullYear(), 0, 1).toISOString().split('T')[0])
      setDateTo(todayISO())
    }
  }

  const selectedCompany = companies.find((company) => company.id === selectedCompanyId)

  const introAside = (
    <div className="billify-surface-muted border-primary-500/20 bg-gradient-to-br from-primary-50 via-white to-white p-5">
      <p className="billify-section-label">Lectura rápida</p>
      <div className="mt-5 space-y-3">
        <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
          <p className="text-sm font-semibold text-dark-light">Empresa activa</p>
          <p className="mt-2 billify-display text-xl font-bold text-dark-DEFAULT">
            {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
          </p>
        </div>
        <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
          <p className="text-sm font-semibold text-dark-light">Última generación</p>
          <p className="mt-2 text-sm font-semibold text-dark-DEFAULT">
            {stats.last_generated_at ? formatDateTime(stats.last_generated_at) : 'Todavía sin reportes'}
          </p>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Analitica y control"
        title="Reportes listos para direccion, seguimiento operativo y descargas reales"
        description="Trabaja con la empresa activa global, ajusta el periodo y genera cortes de ventas, ingresos, clientes o fiscalidad con una experiencia mas clara y profesional."
        actions={
          <button
            onClick={() => handleOpenModal()}
            disabled={!selectedCompanyId}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-5 w-5" />
            <span>Nuevo reporte</span>
          </button>
        }
        aside={introAside}
      />

      {companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Necesitas una empresa para generar reportes"
          description="Crea tu empresa primero y luego podrás emitir reportes de ventas, ingresos, clientes, productos e ITBIS con contexto real."
          actionLabel="Crear mi empresa"
          onAction={() => navigate('/app/empresas')}
        />
      ) : (
        <>
          <SurfaceCard
            title="Contexto de reporteo"
            description="La empresa se define globalmente en el layout. Aquí solo ajustas el rango antes de generar o revisar snapshots."
            action={
              <div className="flex flex-wrap gap-2">
                <button onClick={() => applyPreset('month')} className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT">
                  Este mes
                </button>
                <button onClick={() => applyPreset('30d')} className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT">
                  Últimos 30 días
                </button>
                <button onClick={() => applyPreset('year')} className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT">
                  Este año
                </button>
              </div>
            }
          >
            <div className="rounded-3xl border border-primary-500/12 bg-primary-50/60 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Empresa activa global</p>
              <p className="mt-2 font-bold text-dark-DEFAULT">
                {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
              </p>
              <p className="mt-1 text-sm text-dark-light">
                Si quieres reportar otra empresa, cambia el workspace desde el encabezado o el menú lateral.
              </p>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="billify-input" />
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="billify-input" />
            </div>
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {statCards.map((card) => (
              <MetricCard key={card.label} {...card} />
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
            <SurfaceCard
              title="Catálogo de reportes"
              description="Escoge el snapshot exacto que necesitas descargar o revisar."
              action={isLoading || isFetching ? <Loader2 className="h-5 w-5 animate-spin text-primary-500" /> : null}
            >
              {catalog.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="El catálogo no se pudo cargar todavía"
                  description="Recarga la página o vuelve a abrir el módulo. Billify mostrará los tipos de reporte en cuanto reciba el catálogo."
                  actionLabel="Intentar de nuevo"
                  onAction={() => window.location.reload()}
                />
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  {catalog.map((item) => (
                    <button
                      key={item.report_type}
                      onClick={() => handleOpenModal(item.report_type)}
                      className="rounded-[24px] border border-primary-500/15 bg-primary-50/70 p-5 text-left transition hover:border-primary-500 hover:bg-primary-50"
                    >
                      <div className="inline-flex rounded-2xl bg-primary-500 p-3 text-dark-DEFAULT shadow-[0_18px_34px_-18px_rgba(255,209,0,0.65)]">
                        <FileText className="h-5 w-5" />
                      </div>
                      <p className="mt-4 billify-display text-xl font-bold text-dark-DEFAULT">{item.label}</p>
                      <p className="mt-2 text-sm leading-6 text-dark-light">{item.description}</p>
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
              )}
            </SurfaceCard>

            <SurfaceCard
              title="Último preview"
              description="Consulta el resumen y las primeras filas del reporte seleccionado antes de descargarlo."
            >
              {!previewData ? (
                <EmptyState
                  icon={BarChart3}
                  title="Todavía no has seleccionado un reporte"
                  description="Genera uno nuevo o abre un snapshot del historial para inspeccionar sus datos aquí."
                  actionLabel="Generar reporte"
                  onAction={() => handleOpenModal()}
                />
              ) : (
                <div className="space-y-4">
                  <div className="rounded-[24px] border border-primary-500/15 bg-primary-50/80 p-5">
                    <p className="billify-display text-xl font-bold text-dark-DEFAULT">
                      {previewData?.report?.report_name || previewData?.report_name || 'Preview de reporte'}
                    </p>
                    <p className="mt-1 text-sm text-dark-light">
                      Creado: {formatDateTime(previewData?.report?.created_at || previewData?.created_at || new Date().toISOString())}
                    </p>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {Object.entries(previewSummary)
                      .filter(([, value]) => !Array.isArray(value))
                      .slice(0, 6)
                      .map(([key, value]) => (
                        <div key={key} className="rounded-2xl border border-primary-500/15 bg-white p-4">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">
                            {formatReportSummaryLabel(key)}
                          </p>
                          <p className="mt-2 font-bold text-dark-DEFAULT">{formatSummaryValue(key, value)}</p>
                        </div>
                      ))}
                  </div>

                  <div className="billify-table-wrap">
                    <div className="overflow-x-auto">
                      <table className="billify-table">
                        <thead>
                          <tr>
                            {previewColumns.slice(0, 5).map((column) => (
                              <th key={column.key}>{column.label}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {previewRows.slice(0, 6).map((row, index) => (
                            <tr key={`${row.id || index}`}>
                              {previewColumns.slice(0, 5).map((column) => (
                                <td key={column.key}>{row[column.key] ?? '-'}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </SurfaceCard>
          </div>

          <SurfaceCard
            title="Historial"
            description="Snapshots guardados por empresa y listos para descargar o volver a consultar."
            action={
              stats.last_generated_at ? (
                <span className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-semibold text-dark-light">
                  Último: {formatDateTime(stats.last_generated_at)}
                </span>
              ) : null
            }
          >
            {history.length === 0 ? (
              <EmptyState
                icon={FileSpreadsheet}
                title="Aún no tienes reportes guardados"
                description="Cuando generes snapshots descargables, aparecerán aquí con su periodo, formato y acceso directo."
                actionLabel="Generar mi primer reporte"
                onAction={() => handleOpenModal()}
              />
            ) : (
              <div className="space-y-3">
                {history.map((report) => (
                  <div
                    key={report.id || report.file_name}
                    className="flex flex-col gap-4 rounded-[24px] border border-primary-500/15 bg-primary-50/70 p-5 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div>
                      <p className="billify-display text-lg font-bold text-dark-DEFAULT">
                        {report.report_name || report.report_type}
                      </p>
                      <p className="mt-1 text-sm text-dark-light">
                        {formatReportFormatLabel(report.format)} · {report.row_count || 0} fila(s) · {formatDateTime(report.created_at)}
                      </p>
                      <p className="mt-1 text-sm text-dark-light">
                        Periodo: {report.period_start ? formatDate(report.period_start) : 'Sin inicio'} - {report.period_end ? formatDate(report.period_end) : 'Sin cierre'}
                      </p>
                      {report.is_local_only ? (
                        <p className="mt-2 inline-flex rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.16em] text-amber-700">
                          Solo sesión actual
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => handleSelectHistory(report.id)}
                        className="rounded-2xl border border-secondary-300 px-4 py-2 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
                      >
                        Ver preview
                      </button>
                      {report.id && !isLocalReportId(report.id) ? (
                        <button
                          onClick={() => handleDownload(report.id, report.format)}
                          className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
                        >
                          <Download className="h-4 w-4" />
                          <span>Descargar</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SurfaceCard>
        </>
      )}

      {isModalOpen ? (
        <ReportModal
          companyId={selectedCompanyId}
          catalog={catalog}
          defaultType={defaultType}
          onClose={() => setIsModalOpen(false)}
          onSuccess={handleReportSuccess}
        />
      ) : null}
    </div>
  )
}
