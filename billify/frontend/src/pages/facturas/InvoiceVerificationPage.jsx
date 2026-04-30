import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  FileText,
  Loader2,
  MapPin,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react'

import {
  createPublicInvoiceCheckoutSession,
  getPublicInvoiceCheckoutStatus,
  getPublicInvoiceVerification,
} from '../../services/publicInvoiceService'
import {
  formatCurrency,
  formatDate,
  formatIdNumber,
  formatInvoiceStatus,
  getStatusBadgeClass,
} from '../../utils/formatters'

const EMPTY_ITEMS = []
const EMPTY_INVOICE = {}

const isStripeCheckoutSessionId = (sessionId) => typeof sessionId === 'string' && sessionId.startsWith('cs_')

const getFriendlyCheckoutStatusMessage = () =>
  'Regresaste del portal de pago. Estamos validando el cobro y el estado de la factura se actualizara en breve.'

const buildSummaryCards = (invoice) => ([
  {
    label: 'Total neto',
    value: formatCurrency(invoice.net_total ?? invoice.total, invoice.currency),
    tone: 'border-primary-500/20 bg-primary-50',
  },
  {
    label: 'Pendiente',
    value: formatCurrency(invoice.pending_balance ?? 0, invoice.currency),
    tone: 'border-secondary-300 bg-white',
  },
  {
    label: 'ITBIS',
    value: formatCurrency(invoice.tax_amount ?? 0, invoice.currency),
    tone: 'border-amber-200 bg-amber-50',
  },
  {
    label: 'Emitida',
    value: formatDate(invoice.issue_date),
    tone: 'border-emerald-200 bg-emerald-50',
  },
])

export default function InvoiceVerificationPage() {
  const { invoiceId, verificationCode } = useParams()
  const [searchParams] = useSearchParams()
  const queryClient = useQueryClient()
  const [checkoutError, setCheckoutError] = useState('')
  const paymentState = searchParams.get('payment')
  const sessionId = searchParams.get('session_id')
  const hasValidSessionId = isStripeCheckoutSessionId(sessionId)

  const {
    data,
    error,
    isLoading,
  } = useQuery({
    queryKey: ['public-invoice-verification', invoiceId, verificationCode],
    enabled: Boolean(invoiceId && verificationCode),
    queryFn: () => getPublicInvoiceVerification(invoiceId, verificationCode),
    retry: 0,
    staleTime: 5 * 60 * 1000,
  })

  const statusQuery = useQuery({
    queryKey: ['public-invoice-checkout-status', invoiceId, verificationCode, sessionId],
    enabled: Boolean(invoiceId && verificationCode && hasValidSessionId && paymentState === 'success'),
    queryFn: () => getPublicInvoiceCheckoutStatus(invoiceId, verificationCode, sessionId),
    retry: 0,
    staleTime: 10 * 1000,
  })

  useEffect(() => {
    if (statusQuery.data?.payment_status !== 'paid') return
    queryClient.invalidateQueries({ queryKey: ['public-invoice-verification', invoiceId, verificationCode] })
  }, [invoiceId, queryClient, statusQuery.data?.payment_status, verificationCode])

  const checkoutMutation = useMutation({
    mutationFn: () => createPublicInvoiceCheckoutSession(invoiceId, verificationCode),
    onMutate: () => setCheckoutError(''),
    onSuccess: (payload) => {
      if (payload?.checkout_url) {
        window.location.href = payload.checkout_url
        return
      }
      setCheckoutError('Stripe no devolvio una URL de checkout valida.')
    },
    onError: (mutationError) => {
      setCheckoutError(mutationError.message || 'No se pudo abrir Stripe Checkout.')
    },
  })

  const invoice = data?.invoice ?? null
  const items = invoice?.items ?? EMPTY_ITEMS
  const paymentOptions = data?.payment_options || {}
  const summaryCards = useMemo(() => buildSummaryCards(invoice || EMPTY_INVOICE), [invoice])
  const showSuccessBanner = paymentState === 'success'
  const showCancelledBanner = paymentState === 'cancelled'
  const canPayOnline = Boolean(paymentOptions.can_pay_online)

  if (isLoading) {
    return (
      <div className="billify-shell min-h-screen px-4 py-10">
        <div className="mx-auto flex min-h-[60vh] max-w-3xl items-center justify-center">
          <div className="billify-surface w-full max-w-xl p-10 text-center">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary-600" />
            <p className="mt-4 text-sm font-semibold uppercase tracking-[0.16em] text-primary-700">Validando factura</p>
            <p className="mt-3 text-base text-dark-light">Estamos comprobando que el enlace del QR coincide con un registro real de Billify.</p>
          </div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="billify-shell min-h-screen px-4 py-10">
        <div className="mx-auto max-w-3xl">
          <div className="billify-surface p-8 text-center">
            <XCircle className="mx-auto h-12 w-12 text-red-500" />
            <p className="mt-4 text-xs font-black uppercase tracking-[0.18em] text-red-600">Verificacion invalida</p>
            <h1 className="mt-3 text-3xl font-bold text-dark-DEFAULT">No pudimos validar esta factura</h1>
            <p className="mt-4 text-base leading-7 text-dark-light">
              {error.message || 'El enlace ya no es valido o la factura no existe.'}
            </p>
            <div className="mt-6 flex justify-center">
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-2xl border border-primary-500/25 bg-primary-50 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Volver a Billify</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="billify-shell min-h-screen px-4 py-8 md:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-primary-500/20 bg-white/90 px-4 py-2 text-sm font-bold text-dark-DEFAULT transition hover:bg-primary-50"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Volver a Billify</span>
          </Link>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>Factura verificada</span>
          </div>
        </div>

        {showSuccessBanner ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-700">Pago online</p>
            {!hasValidSessionId ? (
              <p className="mt-2 text-sm text-emerald-900">{getFriendlyCheckoutStatusMessage()}</p>
            ) : statusQuery.isLoading ? (
              <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
                <Loader2 className="h-4 w-4 animate-spin" />
                Confirmando con Stripe y actualizando el estado de la factura...
              </p>
            ) : statusQuery.error ? (
              <p className="mt-2 text-sm text-emerald-900">{getFriendlyCheckoutStatusMessage()}</p>
            ) : (
              <p className="mt-2 text-sm text-emerald-900">
                {statusQuery.data?.payment_status === 'paid'
                  ? 'Stripe confirmo el pago. Esta pagina ya refleja el balance actualizado de la factura.'
                  : 'Stripe aun no marca esta sesion como pagada. Si acabas de completar el cobro, refresca en unos segundos.'}
              </p>
            )}
          </div>
        ) : null}

        {showCancelledBanner ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-700">Pago cancelado</p>
            <p className="mt-2 text-sm text-amber-900">
              No se registro ningun cargo. Puedes volver a intentarlo cuando lo necesites.
            </p>
          </div>
        ) : null}

        <section className="billify-surface overflow-hidden">
          <div className="border-b border-primary-500/10 bg-gradient-to-r from-primary-500/90 via-primary-400/80 to-accent-light/80 px-6 py-6 md:px-8">
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div className="flex items-start gap-4">
                {invoice.company?.logo_url ? (
                  <img
                    src={invoice.company.logo_url}
                    alt={invoice.company.trade_name || invoice.company.legal_name}
                    className="h-16 w-16 rounded-2xl border border-white/50 bg-white object-cover p-2 shadow-sm"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-white/50 bg-white/90 shadow-sm">
                    <Building2 className="h-8 w-8 text-dark-DEFAULT" />
                  </div>
                )}
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-dark-DEFAULT/70">Verificacion publica</p>
                  <h1 className="mt-2 text-3xl font-bold text-dark-DEFAULT">Factura {invoice.invoice_number}</h1>
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-dark-DEFAULT/80">
                    Este documento coincide con un registro real de Billify y funciona como portal de validacion y cobro para el cliente.
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-white/50 bg-white/90 px-4 py-3 shadow-sm">
                <p className="text-[11px] font-black uppercase tracking-[0.18em] text-dark-light">Codigo</p>
                <p className="mt-2 text-lg font-bold tracking-[0.18em] text-dark-DEFAULT">{data.verification_code}</p>
              </div>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {summaryCards.map((card) => (
                <div key={card.label} className={`rounded-2xl border p-4 ${card.tone}`}>
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">{card.label}</p>
                  <p className="mt-3 text-xl font-bold text-dark-DEFAULT">{card.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-[1.25fr_0.95fr]">
              <div className="billify-surface-muted p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Resumen del documento</p>
                    <p className="mt-2 text-lg font-bold text-dark-DEFAULT">Datos principales de la factura</p>
                  </div>
                  <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(invoice.status)}`}>
                    {formatInvoiceStatus(invoice.status)}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Empresa</p>
                    <p className="mt-2 text-base font-bold text-dark-DEFAULT">{invoice.company?.trade_name || invoice.company?.legal_name || 'Empresa'}</p>
                    <p className="mt-2 text-sm text-dark-light">{invoice.company?.legal_name || ''}</p>
                    {invoice.company?.rnc ? <p className="mt-1 text-sm text-dark-light">RNC: {invoice.company.rnc}</p> : null}
                  </div>

                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Cliente</p>
                    <p className="mt-2 text-base font-bold text-dark-DEFAULT">{invoice.customer?.name || 'Cliente'}</p>
                    {invoice.customer?.id_number ? (
                      <p className="mt-2 text-sm text-dark-light">
                        {formatIdNumber(invoice.customer.id_number, invoice.customer.id_type)}
                      </p>
                    ) : null}
                    {invoice.customer?.email ? <p className="mt-1 text-sm text-dark-light">{invoice.customer.email}</p> : null}
                  </div>
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-center gap-2 text-dark-light">
                      <Calendar className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-[0.16em]">Emision</span>
                    </div>
                    <p className="mt-3 text-base font-bold text-dark-DEFAULT">{formatDate(invoice.issue_date)}</p>
                  </div>
                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-center gap-2 text-dark-light">
                      <Calendar className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-[0.16em]">Vencimiento</span>
                    </div>
                    <p className="mt-3 text-base font-bold text-dark-DEFAULT">{formatDate(invoice.due_date) || 'No definido'}</p>
                  </div>
                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-center gap-2 text-dark-light">
                      <FileText className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-[0.16em]">Documento</span>
                    </div>
                    <p className="mt-3 text-base font-bold text-dark-DEFAULT">{invoice.invoice_number}</p>
                  </div>
                </div>

                {invoice.notes ? (
                  <div className="mt-4 rounded-2xl border border-primary-500/10 bg-white p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Notas</p>
                    <p className="mt-3 text-sm leading-6 text-dark-DEFAULT">{invoice.notes}</p>
                  </div>
                ) : null}

                {invoice.terms ? (
                  <div className="mt-4 rounded-2xl border border-primary-500/10 bg-white p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Terminos y condiciones</p>
                    <p className="mt-3 text-sm leading-6 text-dark-DEFAULT">{invoice.terms}</p>
                  </div>
                ) : null}
              </div>

              <div className="billify-surface-muted p-5">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Validacion</p>
                <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 h-5 w-5 text-emerald-700" />
                    <div>
                      <p className="font-bold text-emerald-700">Registro comprobado</p>
                      <p className="mt-2 text-sm leading-6 text-emerald-800">
                        El enlace del QR coincide con la factura almacenada en Billify y los datos visibles corresponden al documento emitido.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-primary-500/10 bg-white p-4">
                  <div className="flex items-center gap-2 text-dark-light">
                    <CreditCard className="h-4 w-4" />
                    <span className="text-xs font-black uppercase tracking-[0.16em]">Cobro online</span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-dark-light">
                    {canPayOnline
                      ? 'Esta factura puede cobrarse en linea con Stripe Checkout. El cliente completa el pago en un formulario seguro alojado por Stripe.'
                      : paymentOptions.reason || 'El cobro online no esta disponible para este documento.'}
                  </p>
                  {checkoutError ? <p className="mt-3 text-sm font-semibold text-red-600">{checkoutError}</p> : null}
                  <button
                    type="button"
                    onClick={() => checkoutMutation.mutate()}
                    disabled={!canPayOnline || checkoutMutation.isPending}
                    className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2.5 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {checkoutMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
                    <span>{checkoutMutation.isPending ? 'Abriendo Stripe...' : 'Pagar en linea'}</span>
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-center gap-2 text-dark-light">
                      <MapPin className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-[0.16em]">Sucursal</span>
                    </div>
                    <p className="mt-3 text-base font-bold text-dark-DEFAULT">{invoice.branch?.name || 'No especificada'}</p>
                    {invoice.branch?.address ? <p className="mt-2 text-sm text-dark-light">{invoice.branch.address}</p> : null}
                    {invoice.branch?.phone ? <p className="mt-1 text-sm text-dark-light">{invoice.branch.phone}</p> : null}
                  </div>

                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-center gap-2 text-dark-light">
                      <User className="h-4 w-4" />
                      <span className="text-xs font-black uppercase tracking-[0.16em]">Contacto empresa</span>
                    </div>
                    <p className="mt-3 text-sm font-semibold text-dark-DEFAULT">{invoice.company?.email || 'Sin correo registrado'}</p>
                    <p className="mt-1 text-sm text-dark-light">{invoice.company?.phone || 'Sin telefono registrado'}</p>
                    {invoice.company?.address ? <p className="mt-2 text-sm leading-6 text-dark-light">{invoice.company.address}</p> : null}
                  </div>

                  <div className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Verificado el</p>
                    <p className="mt-3 text-sm font-semibold text-dark-DEFAULT">
                      {new Date(data.verified_at).toLocaleString('es-DO')}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="billify-surface p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Detalle</p>
              <h2 className="mt-2 text-2xl font-bold text-dark-DEFAULT">Productos incluidos</h2>
            </div>
            <div className="rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-sm font-bold text-primary-700">
              {items.length} item{items.length === 1 ? '' : 's'}
            </div>
          </div>

          <div className="billify-table-wrap mt-6">
            <table className="billify-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Codigo</th>
                  <th>Cantidad</th>
                  <th>Precio</th>
                  <th>ITBIS</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.product_code}-${index}`}>
                    <td className="font-semibold text-dark-DEFAULT">{item.product_name}</td>
                    <td>{item.product_code || 'Sin codigo'}</td>
                    <td>{Number(item.quantity || 0).toFixed(2)}</td>
                    <td>{formatCurrency(item.unit_price || 0, invoice.currency)}</td>
                    <td>{formatCurrency(item.tax_amount || 0, invoice.currency)}</td>
                    <td className="font-bold text-dark-DEFAULT">{formatCurrency(item.total || 0, invoice.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

