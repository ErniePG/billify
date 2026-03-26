import { useState, useEffect } from 'react'
import { 
  Plus, Search, FileText, Eye, Trash2,
  Loader2, Building2, ChevronDown, Download,
  DollarSign, Clock, CheckCircle, XCircle,
  AlertCircle, Calendar, User
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../store/authStore'
import FacturaModal from '../../components/facturas/FacturaModal'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { empresasApi } from '../../hooks/useApi'
import { formatCurrency } from '../../utils/formatters'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function FacturasPage() {
  const { user } = useAuthStore()
  const [facturas, setFacturas] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [sucursales, setSucursales] = useState([])
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null)
  const [stats, setStats] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [filterEstado, setFilterEstado] = useState('all')
  const [filterSucursal, setFilterSucursal] = useState('all')
  const [isLoading, setIsLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [facturaSeleccionada, setFacturaSeleccionada] = useState(null)
  const [modoModal, setModoModal] = useState('crear')
  const [downloadingId, setDownloadingId] = useState(null)
  const { companySettings } = useCompanySettings(empresaSeleccionada)
  const currency = companySettings.currency

  useEffect(() => { fetchEmpresas() }, [user])
  useEffect(() => {
    if (empresaSeleccionada) {
      fetchSucursales()
      fetchFacturas()
      fetchStats()
    }
  }, [empresaSeleccionada, filterEstado, filterSucursal])

  // ── Empresas desde /companies ─────────────────────────
  const fetchEmpresas = async () => {
    try {
      const result = await empresasApi.getAll()
      if (result.success && result.data) {
        setEmpresas(result.data)

        if (result.data.length > 0) {
          const defaultCompanyId =
            result.data.find((empresa) => empresa.id === user?.company_id)?.id ||
            result.data[0].id

          setEmpresaSeleccionada(defaultCompanyId)
        } else {
          setEmpresaSeleccionada(null)
        }
      }
    } catch { toast.error('Error al cargar empresas') }
  }

  // ── Sucursales desde /branches ────────────────────────
  const fetchSucursales = async () => {
    if (!empresaSeleccionada) return
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_URL}/branches?company_id=${empresaSeleccionada}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await res.json()
      // branches retorna data.data (no data.sucursales como antes)
      if (data.success && data.data) setSucursales(data.data)
    } catch (error) { console.error('Error fetching branches:', error) }
  }

  // ── Facturas desde /invoices ──────────────────────────
  const fetchFacturas = async () => {
    if (!empresaSeleccionada) return
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      let url = `${API_URL}/invoices?company_id=${empresaSeleccionada}`
      if (filterEstado !== 'all') url += `&status=${filterEstado}`
      if (filterSucursal !== 'all') url += `&branch_id=${filterSucursal}`

      const res = await fetch(url, { headers: { 'Authorization': `Bearer ${token}` } })
      const data = await res.json()
      if (data.success) setFacturas(data.data || [])
      else throw new Error(data.error)
    } catch { toast.error('Error al cargar facturas') }
    finally { setIsLoading(false) }
  }

  // ── Stats desde /invoices/stats ───────────────────────
  const fetchStats = async () => {
    if (!empresaSeleccionada) return
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_URL}/invoices/stats?company_id=${empresaSeleccionada}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await res.json()
      if (data.success) setStats(data.data)
    } catch (error) { console.error('Error fetching stats:', error) }
  }

  // ── Handlers ──────────────────────────────────────────
  const handleCreate = () => {
    if (!empresaSeleccionada) { toast.error('Selecciona una empresa primero'); return }
    setFacturaSeleccionada(null)
    setModoModal('crear')
    setIsModalOpen(true)
  }

  const handleView = async (factura) => {
    try {
      const token = localStorage.getItem('token')
      const res = await fetch(`${API_URL}/invoices/${factura.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await res.json()
      if (data.success) {
        setFacturaSeleccionada(data.data)
        setModoModal('ver')
        setIsModalOpen(true)
      }
    } catch { toast.error('Error al cargar detalle de factura') }
  }

  // RF-12: Descargar PDF de factura
  const handleDownloadPdf = async (factura) => {
    setDownloadingId(factura.id)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL}/invoices/${factura.id}/pdf`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || 'Error al generar PDF')
      }

      // Trigger de descarga en el browser
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `Factura_${factura.invoice_number || factura.id}.pdf`
      link.click()
      URL.revokeObjectURL(url)
      toast.success('PDF descargado')
    } catch (e) {
      toast.error(e.message)
    } finally {
      setDownloadingId(null)
    }
  }

  const handleAnular = async (factura) => {
    const motivo = prompt('¿Por qué deseas anular esta factura?')
    if (!motivo) return

    try {
      const token = localStorage.getItem('token')
      // PUT /invoices/:id/void (antes era DELETE)
      const res = await fetch(`${API_URL}/invoices/${factura.id}/void`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ void_reason: motivo })
      })
      const data = await res.json()
      if (data.success) {
        toast.success('Factura anulada exitosamente')
        fetchFacturas()
        fetchStats()
      } else throw new Error(data.error)
    } catch (error) { toast.error(error.message || 'Error al anular factura') }
  }

  const handleSuccess = () => {
    fetchFacturas()
    fetchStats()
    setIsModalOpen(false)
    setFacturaSeleccionada(null)
  }

  // ── Helpers de estado ─────────────────────────────────
  const getEstadoColor = (status) => {
    const colors = {
      pendiente: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      pagada:    'bg-green-100  text-green-800  border-green-300',
      vencida:   'bg-red-100    text-red-800    border-red-300',
      parcial:   'bg-blue-100   text-blue-800   border-blue-300',
      voided:    'bg-gray-100   text-gray-600   border-gray-300',
      anulada:   'bg-gray-100   text-gray-600   border-gray-300',
    }
    return colors[status] || 'bg-gray-100 text-gray-600 border-gray-300'
  }

  const getEstadoIcon = (status) => {
    const icons = {
      pendiente: <Clock className="h-3 w-3" />,
      pagada:    <CheckCircle className="h-3 w-3" />,
      vencida:   <AlertCircle className="h-3 w-3" />,
      voided:    <XCircle className="h-3 w-3" />,
      anulada:   <XCircle className="h-3 w-3" />,
    }
    return icons[status] || <Clock className="h-3 w-3" />
  }

  const getEstadoLabel = (status) => {
    const labels = {
      pendiente: 'Pendiente', pagada: 'Pagada', vencida: 'Vencida',
      parcial: 'Parcial', voided: 'Anulada', anulada: 'Anulada'
    }
    return labels[status] || status
  }

  // Filtrar por invoice_number y customers.name
  const facturasFiltradas = facturas.filter(f =>
    f.invoice_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.customers?.name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // ── Render ────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Facturas</h1>
            <p className="text-dark-light mt-2">Gestiona tus comprobantes</p>
          </div>
          <button
            onClick={handleCreate}
            disabled={!empresaSeleccionada}
            className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <Plus className="h-5 w-5" /><span>Nueva Factura</span>
          </button>
        </div>
      </div>

      {/* Selector empresa — solo si tiene más de una */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4">
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary-500" />
          <select
            value={empresaSeleccionada || ''}
            onChange={(e) => setEmpresaSeleccionada(Number(e.target.value))}
            className="w-full pl-10 pr-10 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold appearance-none"
          >
            {empresas.length === 0 && <option value="">Cargando empresas...</option>}
            {empresas.map((empresa) => (
              <option key={empresa.id} value={empresa.id}>{empresa.legal_name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light pointer-events-none" />
        </div>
      </div>

      {/* Stats */}
      {empresaSeleccionada && Object.keys(stats).length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Facturas', value: stats.total_invoices || 0, color: 'bg-primary-500', icon: FileText },
            { label: 'Pendientes',     value: stats.pending || 0,        color: 'bg-yellow-500', icon: Clock },
            { label: 'Pagadas',        value: stats.paid || 0,           color: 'bg-green-500',  icon: CheckCircle },
            { label: 'Vencidas',       value: stats.overdue || 0,        color: 'bg-red-500',    icon: AlertCircle },
          ].map((s, i) => (
            <div key={i} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
              <div className={`${s.color} p-3 rounded-xl`}><s.icon className="h-6 w-6 text-white" /></div>
              <div>
                <p className="text-sm font-semibold text-dark-light">{s.label}</p>
                <p className="text-xl font-bold text-dark-DEFAULT">{s.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Resumen financiero */}
      {empresaSeleccionada && stats.total_billed !== undefined && (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: 'Total Facturado',    value: stats.total_billed,    color: 'text-dark-DEFAULT' },
              { label: 'Total Cobrado',       value: stats.total_collected, color: 'text-green-600' },
              { label: 'Pendiente de Cobro', value: stats.total_pending,   color: 'text-yellow-600' },
            ].map((item, i) => (
              <div key={i} className="text-center">
                <p className="text-sm font-semibold text-dark-light">{item.label}</p>
                <p className={`text-2xl font-bold ${item.color}`}>
                  {formatCurrency(item.value || 0, currency)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filtros */}
      {empresaSeleccionada && (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
              <input
                type="text"
                placeholder="Buscar por número de factura o cliente..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              />
            </div>

            <select
              value={filterEstado}
              onChange={(e) => setFilterEstado(e.target.value)}
              className="w-full lg:w-48 px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold"
            >
              <option value="all">Todos los estados</option>
              <option value="pendiente">Pendientes</option>
              <option value="pagada">Pagadas</option>
              <option value="vencida">Vencidas</option>
              <option value="parcial">Parciales</option>
              <option value="anulada">Anuladas</option>
            </select>

            {sucursales.length > 1 && (
              <select
                value={filterSucursal}
                onChange={(e) => setFilterSucursal(e.target.value)}
                className="w-full lg:w-48 px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold"
              >
                <option value="all">Todas las sucursales</option>
                {/* name (antes nombre) */}
                {sucursales.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </div>
          {searchTerm && (
            <p className="mt-2 text-sm text-dark-light">{facturasFiltradas.length} resultado(s)</p>
          )}
        </div>
      )}

      {/* Sin empresa seleccionada */}
      {!empresaSeleccionada && (
        <div className="text-center py-20">
          <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12">
            <Building2 className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
            <p className="text-lg font-semibold text-dark-DEFAULT">Selecciona una empresa</p>
          </div>
        </div>
      )}

      {/* Loading / Lista de facturas */}
      {isLoading && empresaSeleccionada ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-12 w-12 text-primary-500 animate-spin mb-4" />
          <p className="text-dark-light font-semibold">Cargando facturas...</p>
        </div>
      ) : empresaSeleccionada ? (
        <div className="space-y-4">
          {facturasFiltradas.length === 0 ? (
            <div className="text-center py-12">
              <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12">
                <FileText className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
                {searchTerm ? (
                  <p className="text-lg font-semibold text-dark-DEFAULT">No se encontraron resultados</p>
                ) : (
                  <>
                    <p className="text-lg font-semibold text-dark-DEFAULT">No hay facturas registradas</p>
                    <button
                      onClick={handleCreate}
                      className="mt-4 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-6 rounded-lg transition"
                    >
                      Crear primera factura
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            facturasFiltradas.map((factura) => (
              <div
                key={factura.id}
                className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all"
              >
                <div className="flex flex-col lg:flex-row items-start justify-between gap-4">

                  {/* Info de la factura */}
                  <div className="flex items-start space-x-4 flex-1 w-full">
                    <div className="bg-primary-500 p-4 rounded-xl flex-shrink-0">
                      <FileText className="h-8 w-8 text-dark-DEFAULT" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3 mb-2">
                        {/* invoice_number (antes numero_factura) */}
                        <h3 className="text-xl font-bold text-dark-DEFAULT">{factura.invoice_number}</h3>
                        {/* status (antes estado) */}
                        <span className={`px-3 py-1 rounded-full text-xs font-bold border-2 flex items-center space-x-1 ${getEstadoColor(factura.status)}`}>
                          {getEstadoIcon(factura.status)}
                          <span className="ml-1">{getEstadoLabel(factura.status)}</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-3">
                        <div className="flex items-center text-sm text-dark-light">
                          <User className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                          {/* customers.name (antes clientes.nombre) */}
                          <span className="truncate font-semibold">
                            {factura.customers?.name || 'Cliente no disponible'}
                          </span>
                        </div>

                        {factura.branches && (
                          <div className="flex items-center text-sm text-dark-light">
                            <Building2 className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                            {/* branches.name (antes sucursales.nombre) */}
                            <span className="truncate">{factura.branches.name}</span>
                          </div>
                        )}

                        <div className="flex items-center text-sm text-dark-light">
                          <Calendar className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                          {/* issue_date (antes fecha_emision) */}
                          <span>{new Date(factura.issue_date).toLocaleDateString('es-DO')}</span>
                        </div>

                        <div className="flex items-center text-sm font-bold text-primary-600">
                          <DollarSign className="h-4 w-4 mr-1 flex-shrink-0" />
                          <span>
                            {formatCurrency(factura.total, currency)}
                          </span>
                        </div>
                      </div>

                      {/* notes (antes notas) */}
                      {factura.notes && (
                        <p className="text-sm text-dark-light line-clamp-2 italic">&quot;{factura.notes}&quot;</p>
                      )}
                    </div>
                  </div>

                  {/* Botones de acción */}
                  <div className="flex gap-2 w-full lg:w-auto">

                    {/* Ver detalle */}
                    <button
                      onClick={() => handleView(factura)}
                      className="flex-1 lg:flex-none p-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[90px]"
                    >
                      <Eye className="h-4 w-4" />
                      <span className="text-sm">Ver</span>
                    </button>

                    {/* Descargar PDF — RF-12 */}
                    <button
                      onClick={() => handleDownloadPdf(factura)}
                      disabled={factura.status === 'voided' || factura.status === 'anulada' || downloadingId === factura.id}
                      title="Descargar PDF"
                      className="flex-1 lg:flex-none p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[90px] disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {downloadingId === factura.id
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Download className="h-4 w-4" />
                      }
                      <span className="text-sm">PDF</span>
                    </button>

                    {/* Anular — solo si no está pagada ni anulada */}
                    {factura.status !== 'voided' &&
                     factura.status !== 'anulada' &&
                     factura.status !== 'pagada' && (
                      <button
                        onClick={() => handleAnular(factura)}
                        className="flex-1 lg:flex-none p-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[90px]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="text-sm">Anular</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* Modal de factura */}
      {isModalOpen && (
        <FacturaModal
          factura={facturaSeleccionada}
          empresaId={empresaSeleccionada}
          modo={modoModal}
          onClose={() => { setIsModalOpen(false); setFacturaSeleccionada(null) }}
          onSuccess={handleSuccess}
        />
      )}
    </div>
  )
}
