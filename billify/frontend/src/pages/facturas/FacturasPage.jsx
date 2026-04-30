import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import {
  useQueryClient,
} from '@tanstack/react-query'
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle,
  Download,
  FileText,
  Loader2,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
} from 'lucide-react'
import toast from 'react-hot-toast'

import FacturaModal from '../../components/facturas/FacturaModal'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import EmptyState from '../../components/ui/EmptyState'
import MetricCard from '../../components/ui/MetricCard'
import PageIntro from '../../components/ui/PageIntro'
import SurfaceCard from '../../components/ui/SurfaceCard'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { facturasApi } from '../../hooks/useApi'
import {
  fetchInvoiceDetailQuery,
  invalidateInvoiceWorkspace,
  useInvoicesWorkspaceQuery,
} from '../../hooks/useWorkspaceQueries'
import { getInvoiceEmailErrorMessage } from '../../utils/emailDelivery'
import { formatCurrency, formatDate, formatInvoiceStatus, getStatusBadgeClass } from '../../utils/formatters'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const EMPTY_FACTURAS = []
const EMPTY_SUCURSALES = []
const EMPTY_FACTURAS_STATS = {}

const getMonthStart = () => {
  const date = new Date()
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().split('T')[0]
}

const getToday = () => new Date().toISOString().split('T')[0]

export default function FacturasPage() {
  const queryClient = useQueryClient()
  const {
    companies: empresas,
    activeCompanyId: empresaSeleccionada,
    can,
  } = useCompanyScope()

  const [searchTerm, setSearchTerm] = useState('')
  const [filterEstado, setFilterEstado] = useState('all')
  const [filterSucursal, setFilterSucursal] = useState('all')
  const [dateFrom, setDateFrom] = useState(getMonthStart())
  const [dateTo, setDateTo] = useState(getToday())
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null)
  const [modoModal, setModoModal] = useState('crear')
  const [downloadingId, setDownloadingId] = useState(null)
  const [emailingId, setEmailingId] = useState(null)
  const { companySettings } = useCompanySettings(empresaSeleccionada)
  const currency = companySettings.currency
  const deferredSearchTerm = useDeferredValue(searchTerm)
  const normalizedSearchTerm = deferredSearchTerm.trim()
  const serverSearchTerm = normalizedSearchTerm.length >= 3 ? normalizedSearchTerm : undefined
  const canCreateInvoice = can('create_invoice')
  const canVoidInvoice = can('void_invoice')
  const canSendInvoiceEmail = can('view_invoices')
  const workspaceFilters = useMemo(
    () => ({
      status: filterEstado !== 'all' ? filterEstado : undefined,
      branch_id: filterSucursal !== 'all' ? filterSucursal : undefined,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      search: serverSearchTerm,
    }),
    [dateFrom, dateTo, filterEstado, filterSucursal, serverSearchTerm]
  )
  const {
    data: invoiceWorkspace,
    isLoading,
    isFetching,
    error,
  } = useInvoicesWorkspaceQuery(empresaSeleccionada, workspaceFilters)

  const facturas = invoiceWorkspace?.invoices ?? EMPTY_FACTURAS
  const sucursales = invoiceWorkspace?.branches ?? EMPTY_SUCURSALES
  const stats = invoiceWorkspace?.stats ?? EMPTY_FACTURAS_STATS

  useEffect(() => {
    setFilterSucursal('all')
  }, [empresaSeleccionada])

  useEffect(() => {
    if (!error) return

    console.error('Error loading invoice module:', error)
    toast.error(error.message || 'Error al cargar facturas')
  }, [error])

  const handleCreate = () => {
    if (!empresaSeleccionada) {
      toast.error('Selecciona una empresa primero')
      return
    }

    setFacturaSeleccionada(null)
    setModoModal('crear')
    setIsModalOpen(true)
  }

  const handleView = async (factura) => {
    try {
      const invoiceDetail = await fetchInvoiceDetailQuery(queryClient, factura.id)
      setFacturaSeleccionada(invoiceDetail)
      setModoModal('ver')
      setIsModalOpen(true)
    } catch (error) {
      toast.error(error.message || 'Error al cargar detalle de factura')
    }
  }

  const handleDownloadPdf = async (factura) => {
    setDownloadingId(factura.id)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL}/invoices/${factura.id}/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Error al generar PDF')
      }

      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `Factura_${factura.invoice_number || factura.id}.pdf`
      link.click()
      URL.revokeObjectURL(url)
      toast.success('PDF descargado')
    } catch (error) {
      toast.error(error.message || 'Error al descargar PDF')
    } finally {
      setDownloadingId(null)
    }
  }

  const handleAnular = async (factura) => {
    const motivo = prompt('¿Por qué deseas anular esta factura?')
    if (!motivo) return

    try {
      const result = await facturasApi.void(factura.id, motivo)
      if (!result.success) throw new Error(result.error || 'Error al anular factura')

      toast.success('Factura anulada exitosamente')
      await invalidateInvoiceWorkspace(queryClient, empresaSeleccionada)
    } catch (error) {
      toast.error(error.message || 'Error al anular factura')
    }
  }

  const handleSendInvoiceEmail = async (factura) => {
    if (!factura.customers?.email) {
      toast.error('El cliente no tiene un correo registrado')
      return
    }

    setEmailingId(factura.id)
    try {
      const result = await facturasApi.sendEmail(factura.id)
      if (!result.success) throw new Error(result.error || 'Error al enviar la factura')

      toast.success(`Factura enviada a ${result.data.sent_to}`)
    } catch (error) {
      toast.error(getInvoiceEmailErrorMessage(error.message))
    } finally {
      setEmailingId(null)
    }
  }

  const handleSuccess = async () => {
    if (!empresaSeleccionada) return

    await invalidateInvoiceWorkspace(queryClient, empresaSeleccionada)
    setIsModalOpen(false)
    setFacturaSeleccionada(null)
  }

  const facturasFiltradas = useMemo(() => {
    const term = normalizedSearchTerm.toLowerCase()
    if (!term) return facturas

    return facturas.filter((factura) => {
      const fields = [
        factura.invoice_number,
        factura.customers?.name,
        factura.customers?.id_number,
        factura.branches?.name,
      ]

      return fields.some((field) => field?.toLowerCase().includes(term))
    })
  }, [facturas, normalizedSearchTerm])

  const collectionRate =
    Number(stats.total_billed) > 0
      ? Math.round((Number(stats.total_collected || 0) / Number(stats.total_billed)) * 100)
      : 0

  const averageTicket =
    Number(stats.total_invoices) > 0
      ? Number(stats.total_billed || 0) / Number(stats.total_invoices)
      : 0

  const selectedCompany = empresas.find((empresa) => empresa.id === empresaSeleccionada)

  const statCards = [
    {
      label: 'Facturas emitidas',
      value: stats.total_invoices || 0,
      helper: `${stats.pending || 0} pendientes y ${stats.paid || 0} pagadas`,
      icon: FileText,
      tone: 'primary',
    },
    {
      label: 'Facturado en el periodo',
      value: formatCurrency(stats.total_billed || 0, currency),
      helper: `Ticket promedio: ${formatCurrency(averageTicket || 0, currency)}`,
      icon: Calendar,
      tone: 'dark',
    },
    {
      label: 'Cobrado',
      value: formatCurrency(stats.total_collected || 0, currency),
      helper: `Tasa de cobro actual: ${collectionRate}%`,
      icon: CheckCircle,
      tone: 'success',
    },
    {
      label: 'Pendiente por cobrar',
      value: formatCurrency(stats.total_pending || 0, currency),
      helper: `${stats.overdue || 0} vencida(s) requieren seguimiento`,
      icon: AlertCircle,
      tone: 'warning',
    },
  ]

  const introAside = (
    <>
      <div className="billify-surface-muted border-primary-500/20 bg-gradient-to-br from-primary-50 via-white to-white p-5">
        <p className="billify-section-label">Pulso de cobro</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Empresa activa</p>
            <p className="mt-2 billify-display text-xl font-bold text-dark-DEFAULT">
              {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
            </p>
          </div>
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Cumplimiento de cobro</p>
            <p className="mt-2 billify-display text-3xl font-bold text-dark-DEFAULT">{collectionRate}%</p>
          </div>
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Pendientes</p>
            <p className="mt-2 text-lg font-bold text-amber-600">{stats.pending || 0}</p>
          </div>
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Vencidas</p>
            <p className="mt-2 text-lg font-bold text-red-500">{stats.overdue || 0}</p>
          </div>
        </div>
      </div>
    </>
  )

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Ciclo de facturacion"
        title="Facturas, seguimiento de cobro y control documental"
        description="Trabaja desde una vista mas operativa: usa la empresa activa global, filtra por periodo, controla estados y accede rapido a PDF o anulación cuando haga falta."
        actions={
          <>
            <button
              onClick={handleCreate}
              disabled={!empresaSeleccionada || !canCreateInvoice}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-5 w-5" />
              <span>Nueva factura</span>
            </button>
            <button
              onClick={() => {
                setDateFrom(getMonthStart())
                setDateTo(getToday())
                setFilterEstado('all')
                setFilterSucursal('all')
                setSearchTerm('')
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-secondary-300 px-5 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Restablecer filtros</span>
            </button>
          </>
        }
        aside={introAside}
      />

      {!empresaSeleccionada ? (
        <EmptyState
          icon={Building2}
          title="Necesitas una empresa para emitir facturas"
          description="En un sistema de invoice real, la empresa define numeracion, moneda, impuestos y contexto legal. Selecciona o crea una empresa para continuar."
          actionLabel="Ir a empresas"
          onAction={() => window.location.assign('/app/empresas')}
        />
      ) : (
        <>
          <SurfaceCard
            title="Contexto de trabajo"
            description="La empresa activa se define una sola vez en el encabezado. Aquí solo ajustas periodo y filtros para concentrarte en el lote correcto."
            action={
              <span className="rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-primary-700">
                {facturasFiltradas.length} registro(s)
              </span>
            }
          >
            <div className="rounded-3xl border border-primary-500/12 bg-primary-50/60 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Empresa activa global</p>
              <p className="mt-2 font-bold text-dark-DEFAULT">
                {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
              </p>
              <p className="mt-1 text-sm text-dark-light">
                Si necesitas cambiar de empresa, hazlo desde el selector global del layout.
              </p>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="billify-input" />
              <input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="billify-input" />
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.9fr_0.9fr]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-light" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Buscar por numero, cliente, identificacion o sucursal..."
                  className="billify-input pl-12"
                />
              </div>

              <select value={filterEstado} onChange={(event) => setFilterEstado(event.target.value)} className="billify-select">
                <option value="all">Todos los estados</option>
                <option value="pendiente">Pendientes</option>
                <option value="pagada">Pagadas</option>
                <option value="vencida">Vencidas</option>
                <option value="parcial">Parciales</option>
                <option value="anulada">Anuladas</option>
              </select>

              <select value={filterSucursal} onChange={(event) => setFilterSucursal(event.target.value)} className="billify-select">
                <option value="all">Todas las sucursales</option>
                {sucursales.map((sucursal) => (
                  <option key={sucursal.id} value={sucursal.id}>
                    {sucursal.name}
                  </option>
                ))}
              </select>
            </div>
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <MetricCard key={card.label} {...card} />
            ))}
          </div>

          <SurfaceCard
            title="Libro de facturas"
            description="Consulta el estado de cada comprobante y ejecuta acciones sin perder el contexto de cobro."
            action={
              isLoading || isFetching ? (
                <Loader2 className="h-5 w-5 animate-spin text-primary-500" />
              ) : (
                <span className="rounded-full border border-secondary-300 px-3 py-1 text-xs font-semibold text-dark-light">
                  {formatDate(dateFrom)} - {formatDate(dateTo)}
                </span>
              )
            }
          >
            {isLoading ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary-500" />
                <p className="mt-4 text-sm font-semibold text-dark-light">Cargando facturas...</p>
              </div>
            ) : facturasFiltradas.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={searchTerm ? 'No encontramos facturas con esos filtros' : 'Todavia no hay facturas en este periodo'}
                description={
                  searchTerm
                    ? 'Prueba con otro numero, cliente, sucursal o limpia los filtros para volver a ampliar la vista.'
                    : 'Crea tu primera factura para empezar a ver el ciclo completo de emision, cobro y descarga de PDF.'
                }
                actionLabel={searchTerm ? 'Limpiar busqueda' : 'Crear primera factura'}
                onAction={searchTerm ? () => setSearchTerm('') : handleCreate}
              />
            ) : (
              <>
                <div className="hidden lg:block billify-table-wrap">
                  <div className="overflow-x-auto">
                    <table className="billify-table">
                      <thead>
                        <tr>
                          <th>Factura</th>
                          <th>Cliente</th>
                          <th>Emision</th>
                          <th>Vencimiento</th>
                          <th>Sucursal</th>
                          <th>Estado</th>
                          <th className="text-right">Total</th>
                          <th className="text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {facturasFiltradas.map((factura) => (
                          <tr key={factura.id}>
                            <td>
                              <div>
                                <p className="font-black text-dark-DEFAULT">{factura.invoice_number}</p>
                                {factura.notes ? (
                                  <p className="mt-1 max-w-[260px] truncate text-xs text-dark-light">{factura.notes}</p>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <div className="flex items-start gap-3">
                                <div className="rounded-xl bg-primary-50 p-2 text-primary-700">
                                  <User className="h-4 w-4" />
                                </div>
                                <div>
                                  <p className="font-semibold text-dark-DEFAULT">{factura.customers?.name || 'Cliente no disponible'}</p>
                                  <p className="text-xs text-dark-light">{factura.customers?.id_number || 'Sin identificacion'}</p>
                                </div>
                              </div>
                            </td>
                            <td>{formatDate(factura.issue_date)}</td>
                            <td>{formatDate(factura.due_date)}</td>
                            <td>{factura.branches?.name || 'Principal'}</td>
                            <td>
                              <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(factura.status)}`}>
                                {formatInvoiceStatus(factura.status)}
                              </span>
                            </td>
                            <td className="text-right font-black">
                              <div>
                                <p>{formatCurrency(factura.net_total ?? factura.total ?? 0, currency)}</p>
                                {Number(factura.credit_notes_total || 0) > 0 ? (
                                  <p className="mt-1 text-xs font-semibold text-amber-700">
                                    Creditos: {formatCurrency(factura.credit_notes_total, currency)}
                                  </p>
                                ) : null}
                                {Number(factura.debit_notes_total || 0) > 0 ? (
                                  <p className="mt-1 text-xs font-semibold text-sky-700">
                                    Debitos: {formatCurrency(factura.debit_notes_total, currency)}
                                  </p>
                                ) : null}
                              </div>
                            </td>
                            <td>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => handleView(factura)}
                                  className="rounded-xl border border-secondary-300 px-3 py-2 text-xs font-bold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
                                >
                                  Ver
                                </button>
                                <button
                                  onClick={() => handleDownloadPdf(factura)}
                                  disabled={factura.status === 'voided' || factura.status === 'anulada' || downloadingId === factura.id}
                                  className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-3 py-2 text-xs font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {downloadingId === factura.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                                  <span>PDF</span>
                                </button>
                                {canSendInvoiceEmail ? (
                                  <button
                                    onClick={() => handleSendInvoiceEmail(factura)}
                                    disabled={emailingId === factura.id || !factura.customers?.email}
                                    title={factura.customers?.email ? 'Enviar factura por correo' : 'El cliente no tiene correo registrado'}
                                    className="inline-flex items-center gap-2 rounded-xl border border-primary-500/25 bg-primary-50 px-3 py-2 text-xs font-bold text-dark-DEFAULT transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-50"
                                  >
                                    {emailingId === factura.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Mail className="h-3.5 w-3.5" />}
                                    <span>Email</span>
                                  </button>
                                ) : null}
                                {factura.status !== 'voided' && factura.status !== 'anulada' && factura.status !== 'pagada' ? (
                                  <button
                                    onClick={() => handleAnular(factura)}
                                    disabled={!canVoidInvoice}
                                    className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Anular</span>
                                  </button>
                                ) : null}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4 lg:hidden">
                  {facturasFiltradas.map((factura) => (
                    <article key={factura.id} className="rounded-[24px] border border-primary-500/15 bg-white p-5 shadow-[0_18px_34px_-28px_rgba(32,32,32,0.28)]">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="billify-display text-xl font-bold text-dark-DEFAULT">{factura.invoice_number}</p>
                          <p className="mt-1 text-sm text-dark-light">{factura.customers?.name || 'Cliente no disponible'}</p>
                        </div>
                        <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(factura.status)}`}>
                          {formatInvoiceStatus(factura.status)}
                        </span>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Emision</p>
                          <p className="mt-2 font-semibold text-dark-DEFAULT">{formatDate(factura.issue_date)}</p>
                        </div>
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Vencimiento</p>
                          <p className="mt-2 font-semibold text-dark-DEFAULT">{formatDate(factura.due_date)}</p>
                        </div>
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Sucursal</p>
                          <p className="mt-2 font-semibold text-dark-DEFAULT">{factura.branches?.name || 'Principal'}</p>
                        </div>
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Total</p>
                          <p className="mt-2 font-semibold text-dark-DEFAULT">{formatCurrency(factura.net_total ?? factura.total ?? 0, currency)}</p>
                          {Number(factura.credit_notes_total || 0) > 0 ? (
                            <p className="mt-1 text-xs font-semibold text-amber-700">
                              Creditos: {formatCurrency(factura.credit_notes_total, currency)}
                            </p>
                          ) : null}
                          {Number(factura.debit_notes_total || 0) > 0 ? (
                            <p className="mt-1 text-xs font-semibold text-sky-700">
                              Debitos: {formatCurrency(factura.debit_notes_total, currency)}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button onClick={() => handleView(factura)} className="rounded-xl border border-secondary-300 px-4 py-2 text-sm font-semibold text-dark-light">
                          Ver detalle
                        </button>
                        <button
                          onClick={() => handleDownloadPdf(factura)}
                          disabled={factura.status === 'voided' || factura.status === 'anulada' || downloadingId === factura.id}
                          className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2 text-sm font-bold text-dark-DEFAULT disabled:opacity-50"
                        >
                          {downloadingId === factura.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                          <span>PDF</span>
                        </button>
                        {canSendInvoiceEmail ? (
                          <button
                            onClick={() => handleSendInvoiceEmail(factura)}
                            disabled={emailingId === factura.id || !factura.customers?.email}
                            title={factura.customers?.email ? 'Enviar factura por correo' : 'El cliente no tiene correo registrado'}
                            className="inline-flex items-center gap-2 rounded-xl border border-primary-500/25 bg-primary-50 px-4 py-2 text-sm font-bold text-dark-DEFAULT disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {emailingId === factura.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                            <span>Email</span>
                          </button>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </SurfaceCard>
        </>
      )}

      {isModalOpen ? (
        <FacturaModal
          factura={facturaSeleccionada}
          empresaId={empresaSeleccionada}
          modo={modoModal}
          onClose={() => {
            setIsModalOpen(false)
            setFacturaSeleccionada(null)
          }}
          onSuccess={handleSuccess}
        />
      ) : null}
    </div>
  )
}
