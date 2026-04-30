import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Banknote,
  Building2,
  CheckCircle,
  Clock,
  CreditCard,
  DollarSign,
  FileText,
  Loader2,
  Mail,
  Plus,
  Search,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import toast from 'react-hot-toast'

import PaymentModal from '../../components/pagos/PaymentModal'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { pagosApi } from '../../hooks/useApi'
import {
  invalidatePaymentWorkspace,
  usePaymentsListQuery,
  usePaymentsOverviewQuery,
} from '../../hooks/useWorkspaceQueries'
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

const methodOptions = ['all', 'efectivo', 'tarjeta', 'transferencia', 'cheque', 'stripe']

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
    case 'stripe':
      return CreditCard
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
  const queryClient = useQueryClient()
  const {
    activeCompany,
    activeCompanyId: selectedCompanyId,
  } = useCompanyScope()

  const [searchTerm, setSearchTerm] = useState('')
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedInvoice, setSelectedInvoice] = useState(null)
  const [sendingReminderId, setSendingReminderId] = useState(null)
  const { companySettings } = useCompanySettings(selectedCompanyId)
  const currency = companySettings.currency
  const deferredSearchTerm = useDeferredValue(searchTerm)
  const paymentFilters = useMemo(
    () => ({
      search: deferredSearchTerm.trim() || undefined,
      payment_method: paymentMethodFilter,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
    }),
    [dateFrom, dateTo, deferredSearchTerm, paymentMethodFilter]
  )
  const {
    data: paymentsOverview,
    isLoading: isLoadingOverview,
    isFetching: isFetchingOverview,
    error: overviewError,
  } = usePaymentsOverviewQuery(selectedCompanyId)
  const {
    data: payments = [],
    isLoading,
    isFetching,
    error: paymentsError,
  } = usePaymentsListQuery(selectedCompanyId, paymentFilters)
  const stats = { ...emptyStats, ...(paymentsOverview?.stats || {}) }
  const receivables = paymentsOverview?.receivables || []
  const summaryCurrency = stats.summary_currency || currency

  useEffect(() => {
    if (!overviewError) return

    console.error('Error loading payment overview:', overviewError)
    toast.error(overviewError.message || 'Error al cargar resumen de pagos')
  }, [overviewError])

  useEffect(() => {
    if (!paymentsError) return

    console.error('Error loading payments:', paymentsError)
    toast.error(paymentsError.message || 'Error al cargar pagos')
  }, [paymentsError])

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
    await invalidatePaymentWorkspace(queryClient, selectedCompanyId)
  }

  const handleSendReminder = async (invoice) => {
    if (!invoice?.id) return
    if (!invoice.customers?.email) {
      toast.error('El cliente no tiene correo registrado')
      return
    }

    setSendingReminderId(invoice.id)
    try {
      const result = await pagosApi.sendReceivableReminder(invoice.id)
      if (!result.success) throw new Error(result.error || 'Error al enviar recordatorio')

      toast.success(`Recordatorio enviado a ${result.data.sent_to}`)
      await invalidatePaymentWorkspace(queryClient, selectedCompanyId)
    } catch (error) {
      toast.error(error.message || 'Error al enviar recordatorio')
    } finally {
      setSendingReminderId(null)
    }
  }

  const statCards = [
    {
      label: 'Total Cobrado',
      value: formatCurrency(stats.total_collected, summaryCurrency),
      color: 'bg-primary-500',
      icon: DollarSign,
    },
    {
      label: 'Pagos de Hoy',
      value: formatCurrency(stats.payments_today_total, summaryCurrency),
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
      value: formatCurrency(stats.outstanding_balance, summaryCurrency),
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

      <div className="rounded-xl border border-primary-500/15 bg-primary-50/80 p-4 shadow-sm">
        <div className="flex items-start space-x-3">
          <Building2 className="mt-0.5 h-5 w-5 flex-shrink-0 text-primary-500" />
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Empresa activa global</p>
            <p className="mt-2 font-bold text-dark-DEFAULT">
              {activeCompany?.trade_name || activeCompany?.legal_name || 'Sin empresa'}
            </p>
            <p className="mt-1 text-sm text-dark-light">
              Los balances, cobros e historial se calculan con esta empresa. Cámbiala desde el selector global si necesitas otro contexto.
            </p>
          </div>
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
                        {invoice.customers?.email ? <span>Email: {invoice.customers.email}</span> : null}
                      </div>
                      {invoice.customers?.notes ? (
                        <div className="rounded-xl border border-secondary-300 bg-white/80 px-3 py-2 text-xs text-dark-light">
                          Nota del cliente: {String(invoice.customers.notes).slice(0, 160)}
                        </div>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-3 md:min-w-[320px]">
                      <div className="rounded-xl bg-white p-3 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Pagado</p>
                        <p className="mt-1 font-bold text-green-600">
                          {formatCurrency(invoice.total_paid, invoice.currency || currency)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-white p-3 shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Pendiente</p>
                        <p className="mt-1 font-bold text-yellow-600">
                          {formatCurrency(invoice.pending_balance, invoice.currency || currency)}
                        </p>
                        {invoice.pending_balance_base != null && (invoice.currency || currency) !== (invoice.base_currency || summaryCurrency) ? (
                          <p className="mt-1 text-xs text-dark-light">
                            Base: {formatCurrency(invoice.pending_balance_base, invoice.base_currency || summaryCurrency)}
                          </p>
                        ) : null}
                      </div>
                      <button
                        onClick={() => handleCreate(invoice)}
                        className="rounded-xl bg-primary-500 px-4 py-2 font-semibold text-dark-DEFAULT transition hover:bg-primary-600"
                      >
                        Registrar pago
                      </button>
                      <button
                        onClick={() => handleSendReminder(invoice)}
                        disabled={sendingReminderId === invoice.id || !invoice.customers?.email}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-primary-500/25 bg-white px-4 py-2 font-semibold text-dark-DEFAULT transition hover:bg-primary-50 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Mail className={`h-4 w-4 ${sendingReminderId === invoice.id ? 'animate-pulse' : ''}`} />
                        <span>{sendingReminderId === invoice.id ? 'Enviando...' : 'Recordatorio'}</span>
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
                      <p className="font-bold text-dark-DEFAULT">{formatCurrency(item.total, summaryCurrency)}</p>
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
                        {formatCurrency(payment.amount, payment.currency || payment.invoice_currency || currency)}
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
                        {formatCurrency(
                          payment.invoice_pending_balance,
                          payment.invoice_currency || payment.currency || currency
                        )}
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

      {(isFetching || isFetchingOverview) && !isLoading && !isLoadingOverview ? (
        <div className="flex justify-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-500/20 bg-primary-50 px-4 py-2 text-sm font-semibold text-primary-700">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Actualizando cobros...</span>
          </div>
        </div>
      ) : null}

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

