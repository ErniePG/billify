import { useEffect, useState } from 'react'
import {
  Banknote,
  Building2,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Loader2,
  Plus,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import toast from 'react-hot-toast'

import PaymentModal from '../../components/pagos/PaymentModal'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { empresasApi, pagosApi } from '../../hooks/useApi'
import { useAuthStore } from '../../store/authStore'
import { formatCurrency, formatDate, formatPaymentMethod } from '../../utils/formatters'

const emptyStats = {
  total_payments: 0,
  total_collected: 0,
  payments_today_count: 0,
  payments_today_total: 0,
  payments_this_month_total: 0,
  average_payment: 0,
  open_receivables: 0,
  outstanding_balance: 0,
  methods_breakdown: [],
}

const methodOptions = ['all', 'efectivo', 'tarjeta', 'transferencia', 'cheque']

const getMethodIcon = (method) => {
  switch (method) {
    case 'efectivo':
      return Banknote
    case 'tarjeta':
      return CreditCard
    case 'transferencia':
      return TrendingUp
    case 'cheque':
      return Wallet
    default:
      return DollarSign
  }
}

const getPaymentStatusBadge = (status) => {
  if (status === 'cancelled') {
    return 'bg-red-100 text-red-800 border-red-300'
  }
  return 'bg-green-100 text-green-800 border-green-300'
}

const getPaymentStatusLabel = (status) => {
  if (status === 'cancelled') return 'Cancelado'
  return 'Aplicado'
}

export default function PagosPage() {
  const { user } = useAuthStore()

  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [payments, setPayments] = useState([])
  const [stats, setStats] = useState(emptyStats)
  const [receivables, setReceivables] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [isLoadingOverview, setIsLoadingOverview] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const { companySettings } = useCompanySettings(selectedCompanyId)
  const currency = companySettings.currency

  useEffect(() => {
    const fetchCompanies = async () => {
      try {
        const result = await empresasApi.getAll()
        if (result.success && result.data?.length > 0) {
          setCompanies(result.data)
          const defaultId = user?.company_id || result.data[0].id
          setSelectedCompanyId(defaultId)
        }
      } catch (error) {
        console.error('Error loading companies:', error)
        toast.error('Error al cargar empresas')
      }
    }

    fetchCompanies()
  }, [user])

  useEffect(() => {
    if (!selectedCompanyId) return
    loadOverview()
  }, [selectedCompanyId])

  useEffect(() => {
    if (!selectedCompanyId) return

    const timeout = setTimeout(() => {
      loadPayments()
    }, 350)

    return () => clearTimeout(timeout)
  }, [selectedCompanyId, searchTerm, paymentMethodFilter, dateFrom, dateTo])

  const loadOverview = async () => {
    if (!selectedCompanyId) return

    setIsLoadingOverview(true)
    try {
      const [statsResult, receivablesResult] = await Promise.allSettled([
        pagosApi.getStats(selectedCompanyId),
        pagosApi.getReceivables(selectedCompanyId),
      ])

      if (statsResult.status === 'fulfilled') {
        if (!statsResult.value.success) {
          throw new Error(statsResult.value.error || 'Error loading stats')
        }
        setStats({ ...emptyStats, ...(statsResult.value.data || {}) })
      }

      if (receivablesResult.status === 'fulfilled') {
        if (!receivablesResult.value.success) {
          throw new Error(receivablesResult.value.error || 'Error loading receivables')
        }
        setReceivables(receivablesResult.value.data || [])
      }

      if (statsResult.status === 'rejected') {
        throw statsResult.reason
      }

      if (receivablesResult.status === 'rejected') {
        throw receivablesResult.reason
      }
    } catch (error) {
      console.error('Error loading payment overview:', error)
      toast.error(error.message || 'Error al cargar resumen de pagos')
    } finally {
      setIsLoadingOverview(false)
    }
  }

  const loadPayments = async () => {
    if (!selectedCompanyId) return

    setIsLoading(true)
    try {
      const result = await pagosApi.getAll(selectedCompanyId, {
        search: searchTerm || undefined,
        payment_method: paymentMethodFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      })

      if (!result.success) throw new Error(result.error || 'Error loading payments')

      setPayments(result.data || [])
    } catch (error) {
      console.error('Error loading payments:', error)
      toast.error(error.message || 'Error al cargar pagos')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreate = (invoice = null) => {
    if (!selectedCompanyId) {
      toast.error('Selecciona una empresa primero')
      return
    }

    if (receivables.length === 0) {
      toast.error('No hay facturas con balance pendiente')
      return
    }

    setSelectedInvoice(invoice)
    setIsModalOpen(true)
  }

  const handleModalSuccess = async () => {
    setIsModalOpen(false)
    setSelectedInvoice(null)
    await Promise.all([loadOverview(), loadPayments()])
  }

  const statCards = [
    {
      label: 'Total Cobrado',
      value: formatCurrency(stats.total_collected, currency),
      color: 'bg-primary-500',
      icon: DollarSign,
    },
    {
      label: 'Pagos de Hoy',
      value: formatCurrency(stats.payments_today_total, currency),
      color: 'bg-accent-light',
      icon: TrendingUp,
    },
    {
      label: 'Facturas por Cobrar',
      value: stats.open_receivables,
      color: 'bg-yellow-500',
      icon: Clock,
    },
    {
      label: 'Balance Pendiente',
      value: formatCurrency(stats.outstanding_balance, currency),
      color: 'bg-green-500',
      icon: Wallet,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="flex items-center justify-between pt-4">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Pagos</h1>
            <p className="mt-2 text-dark-light">Registra cobros y monitorea balances pendientes</p>
          </div>
          <button
            onClick={() => handleCreate()}
            disabled={!selectedCompanyId}
            className="flex items-center space-x-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT shadow-lg transition hover:bg-primary-600 hover:scale-105 disabled:cursor-not-allowed disabled:opacity-50 disabled:transform-none"
          >
            <Plus className="h-5 w-5" />
            <span>Registrar Pago</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-4 shadow-md">
        <div className="flex items-center space-x-3">
          <Building2 className="h-5 w-5 flex-shrink-0 text-primary-500" />
          <label className="whitespace-nowrap text-sm font-semibold text-dark-light">Empresa:</label>
          <select
            value={selectedCompanyId || ''}
            onChange={(event) => setSelectedCompanyId(Number(event.target.value))}
            className="flex-1 rounded-lg border-2 border-secondary-300 px-3 py-2 font-semibold text-dark-DEFAULT focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            {companies.length === 0 && <option value="">Cargando empresas...</option>}
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.legal_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <div
            key={index}
            className="flex items-center space-x-4 rounded-xl border-2 border-primary-500/20 bg-white p-4 shadow-md"
          >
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

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-dark-DEFAULT">Cuentas por Cobrar</h2>
              <p className="mt-1 text-sm text-dark-light">Facturas abiertas listas para cobrar</p>
            </div>
            <span className="rounded-full bg-primary-50 px-3 py-1 text-xs font-bold text-primary-600">
              {receivables.length} abiertas
            </span>
          </div>

          {isLoadingOverview ? (
            <div className="flex flex-col items-center justify-center py-16">
              <Loader2 className="mb-4 h-10 w-10 animate-spin text-primary-500" />
              <p className="font-semibold text-dark-light">Cargando balances...</p>
            </div>
          ) : receivables.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-10 text-center">
              <CheckCircle className="mx-auto mb-4 h-14 w-14 text-green-500" />
              <p className="text-lg font-semibold text-dark-DEFAULT">No hay balances pendientes</p>
              <p className="mt-2 text-sm text-dark-light">
                Todo lo facturado esta al dia o aun no tienes facturas pendientes de cobrar.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {receivables.slice(0, 5).map((invoice) => (
                <div
                  key={invoice.id}
                  className="rounded-2xl border-2 border-primary-500/15 bg-primary-50 p-4"
                >
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <FileText className="h-4 w-4 text-primary-500" />
                        <span className="font-bold text-dark-DEFAULT">{invoice.invoice_number}</span>
                        {invoice.days_overdue > 0 && (
                          <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-bold text-red-700">
                            {invoice.days_overdue} dias vencida
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-dark-DEFAULT">
                        {invoice.customers?.name || 'Cliente no disponible'}
                      </p>
                      <div className="flex flex-wrap gap-4 text-sm text-dark-light">
                        <span>Emision: {formatDate(invoice.issue_date)}</span>
                        <span>Vence: {formatDate(invoice.due_date || invoice.issue_date)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 md:min-w-[270px]">
                      <div className="rounded-xl bg-white p-3 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Pagado</p>
                        <p className="mt-1 font-bold text-green-600">{formatCurrency(invoice.total_paid, currency)}</p>
                      </div>
                      <div className="rounded-xl bg-white p-3 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Pendiente</p>
                        <p className="mt-1 font-bold text-yellow-600">
                          {formatCurrency(invoice.pending_balance, currency)}
                        </p>
                      </div>
                      <button
                        onClick={() => handleCreate(invoice)}
                        className="col-span-2 rounded-xl bg-primary-500 px-4 py-2 font-semibold text-dark-DEFAULT transition hover:bg-primary-600"
                      >
                        Registrar pago
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
          <h2 className="mb-4 text-lg font-bold text-dark-DEFAULT">Distribucion por Metodo</h2>
          <div className="space-y-4">
            {(stats.methods_breakdown || []).map((item) => {
              const Icon = getMethodIcon(item.payment_method)
              return (
                <div key={item.payment_method} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="rounded-lg bg-primary-500 p-2 text-white">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-dark-DEFAULT">{item.label}</p>
                        <p className="text-xs text-dark-light">{item.count} pago(s)</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-dark-DEFAULT">{formatCurrency(item.total, currency)}</p>
                      <p className="text-xs text-dark-light">{Number(item.percentage || 0).toFixed(2)}%</p>
                    </div>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-secondary-200">
                    <div
                      className="h-full rounded-full bg-primary-500 transition-all"
                      style={{ width: `${Math.min(Number(item.percentage || 0), 100)}%` }}
                    />
                  </div>
                </div>
              )
            })}

            {(stats.methods_breakdown || []).length === 0 && (
              <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-8 text-center">
                <DollarSign className="mx-auto mb-3 h-10 w-10 text-dark-light opacity-60" />
                <p className="font-semibold text-dark-DEFAULT">Aun no hay pagos registrados</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-light" />
            <input
              type="text"
              placeholder="Buscar por factura, cliente o referencia..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              className="w-full rounded-xl border-2 border-secondary-300 py-3 pl-10 pr-4 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <select
            value={paymentMethodFilter}
            onChange={(event) => setPaymentMethodFilter(event.target.value)}
            className="rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold text-dark-DEFAULT focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            {methodOptions.map((method) => (
              <option key={method} value={method}>
                {method === 'all' ? 'Todos los metodos' : formatPaymentMethod(method)}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            className="rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold text-dark-DEFAULT focus:outline-none focus:ring-2 focus:ring-primary-500"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            className="rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold text-dark-DEFAULT focus:outline-none focus:ring-2 focus:ring-primary-500"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="mb-4 h-12 w-12 animate-spin text-primary-500" />
          <p className="font-semibold text-dark-light">Cargando pagos...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-12 text-center shadow-md">
          <Banknote className="mx-auto mb-4 h-16 w-16 text-dark-light opacity-50" />
          <p className="text-lg font-semibold text-dark-DEFAULT">
            {searchTerm || paymentMethodFilter !== 'all' || dateFrom || dateTo
              ? 'No se encontraron pagos con esos filtros'
              : 'Aun no has registrado pagos'}
          </p>
          {!searchTerm && paymentMethodFilter === 'all' && !dateFrom && !dateTo && (
            <button
              onClick={() => handleCreate()}
              className="mt-4 rounded-lg bg-primary-500 px-6 py-2 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
            >
              Registrar primer pago
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border-2 border-primary-500/20 bg-white shadow-md">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-primary-500/20">
              <thead className="bg-gradient-to-r from-primary-500 to-accent-light">
                <tr>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Factura
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Cliente
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Fecha
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Monto
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Metodo
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Referencia
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Balance restante
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-bold uppercase tracking-wider text-dark-DEFAULT">
                    Estado
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-200 bg-white">
                {payments.map((payment) => {
                  const MethodIcon = getMethodIcon(payment.payment_method)

                  return (
                    <tr key={payment.id} className="transition-colors hover:bg-primary-50">
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="font-bold text-dark-DEFAULT">
                          {payment.invoices?.invoice_number || 'N/A'}
                        </div>
                        <div className="text-xs text-dark-light">
                          {payment.invoices?.status || 'sin estado'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="font-semibold text-dark-DEFAULT">
                          {payment.customers?.name || 'Cliente no disponible'}
                        </div>
                        <div className="text-xs text-dark-light">
                          {payment.customers?.id_number || 'Sin identificacion'}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-dark-light">
                        {formatDate(payment.payment_date)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-bold text-dark-DEFAULT">
                        {formatCurrency(payment.amount, currency)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <div className="flex items-center space-x-2">
                          <div className="rounded-lg bg-primary-500 p-2 text-white">
                            <MethodIcon className="h-4 w-4" />
                          </div>
                          <span className="text-sm font-semibold text-dark-DEFAULT">
                            {formatPaymentMethod(payment.payment_method)}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-xs font-mono text-dark-light">
                        {payment.payment_reference || 'Sin referencia'}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-sm font-semibold text-yellow-700">
                        {formatCurrency(payment.invoice_pending_balance, currency)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4">
                        <span
                          className={`inline-flex items-center rounded-full border-2 px-3 py-1 text-xs font-bold ${getPaymentStatusBadge(payment.status)}`}
                        >
                          {getPaymentStatusLabel(payment.status)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <PaymentModal
          companyId={selectedCompanyId}
          currency={currency}
          receivables={receivables}
          defaultInvoice={selectedInvoice}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedInvoice(null)
          }}
          onSuccess={handleModalSuccess}
        />
      )}
    </div>
  )
}
