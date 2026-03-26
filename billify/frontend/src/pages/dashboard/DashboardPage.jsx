import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  DollarSign,
  FileSpreadsheet,
  FileText,
  Loader2,
  Package,
  Plus,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { clientesApi, empresasApi, facturasApi, pagosApi, productosApi } from '../../hooks/useApi'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { useAuthStore } from '../../store/authStore'
import { formatCurrency, formatDate, formatInvoiceStatus, getStatusBadgeClass } from '../../utils/formatters'

const emptyOverview = {
  invoices: {},
  customers: {},
  products: {},
  payments: {},
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const { user } = useAuthStore()

  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [overview, setOverview] = useState(emptyOverview)
  const [recentInvoices, setRecentInvoices] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const { companySettings } = useCompanySettings(selectedCompanyId)

  useEffect(() => {
    const loadCompanies = async () => {
      setIsLoading(true)
      try {
        const result = await empresasApi.getAll()
        if (!result.success) throw new Error(result.error || 'Error al cargar empresas')

        const nextCompanies = result.data || []
        setCompanies(nextCompanies)

        const defaultCompanyId =
          nextCompanies.find((company) => company.id === user?.company_id)?.id ||
          nextCompanies[0]?.id ||
          null

        setSelectedCompanyId(defaultCompanyId)
      } catch (error) {
        console.error('Error loading dashboard companies:', error)
        toast.error(error.message || 'Error al cargar el dashboard')
      } finally {
        setIsLoading(false)
      }
    }

    loadCompanies()
  }, [user])

  useEffect(() => {
    if (!selectedCompanyId) {
      setOverview(emptyOverview)
      setRecentInvoices([])
      return
    }

    const loadOverview = async () => {
      setIsRefreshing(true)
      try {
        const [
          invoicesStatsResult,
          customersStatsResult,
          productsStatsResult,
          paymentsStatsResult,
          invoicesResult,
        ] = await Promise.all([
          facturasApi.getStats(selectedCompanyId),
          clientesApi.getStats(selectedCompanyId),
          productosApi.getStats(selectedCompanyId),
          pagosApi.getStats(selectedCompanyId),
          facturasApi.getAll(selectedCompanyId),
        ])

        if (!invoicesStatsResult.success) throw new Error(invoicesStatsResult.error || 'Error al cargar facturas')
        if (!customersStatsResult.success) throw new Error(customersStatsResult.error || 'Error al cargar clientes')
        if (!productsStatsResult.success) throw new Error(productsStatsResult.error || 'Error al cargar productos')
        if (!paymentsStatsResult.success) throw new Error(paymentsStatsResult.error || 'Error al cargar pagos')
        if (!invoicesResult.success) throw new Error(invoicesResult.error || 'Error al cargar actividad reciente')

        const nextInvoices = [...(invoicesResult.data || [])]
          .sort((left, right) => new Date(right.issue_date) - new Date(left.issue_date))
          .slice(0, 6)

        setOverview({
          invoices: invoicesStatsResult.data || {},
          customers: customersStatsResult.data || {},
          products: productsStatsResult.data || {},
          payments: paymentsStatsResult.data || {},
        })
        setRecentInvoices(nextInvoices)
      } catch (error) {
        console.error('Error loading dashboard overview:', error)
        toast.error(error.message || 'Error al cargar el resumen de la empresa')
      } finally {
        setIsRefreshing(false)
      }
    }

    loadOverview()
  }, [selectedCompanyId])

  const selectedCompany = companies.find((company) => company.id === selectedCompanyId) || null
  const currency = companySettings.currency

  const onboardingSteps = useMemo(() => {
    const hasCompany = companies.length > 0
    const hasCustomers = (overview.customers.total || 0) > 0
    const hasProducts = (overview.products.total_products || 0) > 0
    const hasInvoices = (overview.invoices.total_invoices || 0) > 0

    return [
      {
        id: 'company',
        title: 'Crear empresa',
        description: 'Configura la base legal y fiscal de tu negocio.',
        done: hasCompany,
        actionLabel: 'Ir a empresas',
        action: () => navigate('/app/empresas'),
      },
      {
        id: 'customer',
        title: 'Registrar cliente',
        description: 'Agrega tus primeros clientes para poder facturar.',
        done: hasCustomers,
        actionLabel: 'Ir a clientes',
        action: () => navigate('/app/clientes'),
      },
      {
        id: 'product',
        title: 'Registrar producto o servicio',
        description: 'Carga tu catálogo con precios, impuestos y unidades.',
        done: hasProducts,
        actionLabel: 'Ir a productos',
        action: () => navigate('/app/productos'),
      },
      {
        id: 'invoice',
        title: 'Emitir tu primera factura',
        description: 'Con clientes y productos listos, ya puedes facturar.',
        done: hasInvoices,
        actionLabel: 'Ir a facturas',
        action: () => navigate('/app/facturas'),
      },
    ]
  }, [companies.length, navigate, overview.customers.total, overview.invoices.total_invoices, overview.products.total_products])

  const firstPendingStep = onboardingSteps.find((step) => !step.done)
  const completedSteps = onboardingSteps.filter((step) => step.done).length

  const statCards = [
    {
      label: 'Facturas este mes',
      value: overview.invoices.month_invoices || 0,
      helper: `${overview.invoices.total_invoices || 0} total`,
      icon: FileText,
      color: 'bg-primary-500',
    },
    {
      label: 'Total facturado',
      value: formatCurrency(overview.invoices.total_billed || 0, currency),
      helper: `Mes actual: ${formatCurrency(overview.invoices.month_total || 0, currency)}`,
      icon: DollarSign,
      color: 'bg-dark-light',
    },
    {
      label: 'Total cobrado',
      value: formatCurrency(overview.payments.total_collected || 0, currency),
      helper: `${overview.payments.total_payments || 0} pago(s) registrados`,
      icon: CheckCircle2,
      color: 'bg-green-500',
    },
    {
      label: 'Pendiente por cobrar',
      value: formatCurrency(
        overview.payments.outstanding_balance || overview.invoices.total_pending || 0,
        currency
      ),
      helper: `${overview.payments.open_receivables || 0} cuenta(s) abierta(s)`,
      icon: AlertTriangle,
      color: 'bg-yellow-500',
    },
    {
      label: 'Clientes activos',
      value: overview.customers.total || 0,
      helper: `${overview.customers.companies || 0} empresa(s) y ${overview.customers.individuals || 0} persona(s)`,
      icon: Users,
      color: 'bg-blue-500',
    },
    {
      label: 'Productos activos',
      value: overview.products.total_products || 0,
      helper: `${overview.products.services || 0} servicio(s) y ${overview.products.physical_products || 0} producto(s)`,
      icon: Package,
      color: 'bg-accent-light',
    },
  ]

  const financialChartData = [
    { name: 'Facturado', value: overview.invoices.total_billed || 0, color: '#202020' },
    { name: 'Cobrado', value: overview.payments.total_collected || 0, color: '#10B981' },
    { name: 'Pendiente', value: overview.payments.outstanding_balance || overview.invoices.total_pending || 0, color: '#F59E0B' },
  ]

  const operationsChartData = [
    { name: 'Clientes', value: overview.customers.total || 0 },
    { name: 'Productos', value: overview.products.total_products || 0 },
    { name: 'Facturas', value: overview.invoices.total_invoices || 0 },
    { name: 'Pagos', value: overview.payments.total_payments || 0 },
  ]

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary-500" />
        <p className="mt-4 text-sm font-semibold text-dark-light">Cargando tu panel de control...</p>
      </div>
    )
  }

  if (companies.length === 0) {
    return (
      <div className="space-y-6">
        <div className="relative overflow-hidden rounded-[28px] border border-primary-500/20 bg-white shadow-[0_20px_60px_-24px_rgba(32,32,32,0.28)]">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
          <div className="grid gap-8 p-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <p className="inline-flex rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-black uppercase tracking-[0.24em] text-primary-700">
                Bienvenida inicial
              </p>
              <h1 className="mt-5 max-w-3xl text-4xl font-black tracking-tight text-dark-DEFAULT">
                Tu cuenta está lista. Ahora toca crear la empresa con la que vas a facturar.
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-dark-light">
                En sistemas de facturación reales, el primer paso siempre es definir la empresa. Desde ahí ya podrás registrar clientes, productos, emitir facturas y generar reportes.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  onClick={() => navigate('/app/empresas')}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
                >
                  <Building2 className="h-5 w-5" />
                  <span>Crear mi empresa</span>
                </button>
                <button
                  onClick={() => navigate('/app/configuracion')}
                  className="inline-flex items-center gap-2 rounded-xl border-2 border-secondary-300 px-6 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
                >
                  <FileSpreadsheet className="h-5 w-5" />
                  <span>Ver configuración</span>
                </button>
              </div>
            </div>

            <div className="rounded-[24px] border border-primary-500/15 bg-gradient-to-br from-primary-50 via-white to-white p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="rounded-xl bg-primary-500 p-3">
                  <BarChart3 className="h-6 w-6 text-dark-DEFAULT" />
                </div>
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.2em] text-primary-700">Checklist inicial</p>
                  <p className="text-sm text-dark-light">Sigue este orden para arrancar sin perderte.</p>
                </div>
              </div>

              <div className="space-y-3">
                {onboardingSteps.map((step, index) => (
                  <div key={step.id} className="rounded-2xl border border-primary-500/10 bg-white p-4">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-full bg-primary-500 font-black text-dark-DEFAULT">
                        {index + 1}
                      </div>
                      <div>
                        <p className="font-bold text-dark-DEFAULT">{step.title}</p>
                        <p className="mt-1 text-sm leading-6 text-dark-light">{step.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-[28px] border border-primary-500/20 bg-white shadow-[0_20px_60px_-24px_rgba(32,32,32,0.28)]">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="grid gap-8 p-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="inline-flex rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-black uppercase tracking-[0.24em] text-primary-700">
              Panel operativo
            </p>
            <h1 className="mt-5 text-4xl font-black tracking-tight text-dark-DEFAULT">
              {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Tu empresa'} en control
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-dark-light">
              Revisa el estado de tu operación, detecta qué te falta para completar el flujo de facturación y entra directo a la siguiente acción importante.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => navigate('/app/facturas')}
                className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
              >
                <Plus className="h-5 w-5" />
                <span>Nueva factura</span>
              </button>
              <button
                onClick={() => navigate('/app/reportes')}
                className="inline-flex items-center gap-2 rounded-xl border-2 border-secondary-300 px-5 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
              >
                <FileSpreadsheet className="h-5 w-5" />
                <span>Ir a reportes</span>
              </button>
            </div>
          </div>

          <div className="rounded-[24px] border border-primary-500/15 bg-gradient-to-br from-primary-50 via-white to-white p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-black uppercase tracking-[0.2em] text-primary-700">Progreso de configuración</p>
                <p className="mt-2 text-3xl font-black text-dark-DEFAULT">{completedSteps}/4</p>
                <p className="mt-2 text-sm text-dark-light">
                  {firstPendingStep
                    ? `Siguiente paso recomendado: ${firstPendingStep.title}.`
                    : 'Tu flujo base ya está completo. Ya puedes operar con normalidad.'}
                </p>
              </div>
              {isRefreshing && <Loader2 className="h-5 w-5 animate-spin text-primary-500" />}
            </div>

            <div className="mt-6 h-3 overflow-hidden rounded-full bg-secondary-200">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary-500 via-accent-light to-primary-500 transition-all"
                style={{ width: `${(completedSteps / onboardingSteps.length) * 100}%` }}
              />
            </div>

            <div className="mt-6 space-y-3">
              {onboardingSteps.map((step) => (
                <button
                  key={step.id}
                  onClick={step.action}
                  className="flex w-full items-center justify-between rounded-2xl border border-primary-500/10 bg-white p-4 text-left transition hover:border-primary-500 hover:shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 rounded-full p-1.5 ${step.done ? 'bg-green-100 text-green-700' : 'bg-primary-50 text-primary-700'}`}>
                      {step.done ? <CheckCircle2 className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
                    </div>
                    <div>
                      <p className="font-bold text-dark-DEFAULT">{step.title}</p>
                      <p className="mt-1 text-sm leading-6 text-dark-light">{step.description}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-primary-700">
                    {step.done ? 'Listo' : 'Abrir'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border-2 border-primary-500/20 bg-white p-4 shadow-md">
        <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary-500" />
            <select
              value={selectedCompanyId || ''}
              onChange={(event) => setSelectedCompanyId(event.target.value ? Number(event.target.value) : null)}
              className="flex-1 rounded-xl border-2 border-secondary-300 px-4 py-3 font-semibold focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.legal_name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none -ml-10 h-5 w-5 text-dark-light" />
          </div>
          <button
            onClick={() => navigate('/app/empresas')}
            className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-secondary-300 px-5 py-3 font-semibold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
          >
            <Building2 className="h-5 w-5" />
            <span>Gestionar empresas</span>
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {statCards.map((stat) => (
          <div key={stat.label} className="rounded-2xl border-2 border-primary-500/15 bg-white p-5 shadow-md">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-dark-light">{stat.label}</p>
                <p className="mt-3 text-2xl font-black text-dark-DEFAULT">{stat.value}</p>
                <p className="mt-2 text-sm text-dark-light">{stat.helper}</p>
              </div>
              <div className={`${stat.color} rounded-2xl p-3 shadow-md`}>
                <stat.icon className="h-6 w-6 text-white" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border-2 border-primary-500/15 bg-white p-6 shadow-md">
          <div className="mb-5">
            <h2 className="text-lg font-black text-dark-DEFAULT">Flujo financiero actual</h2>
            <p className="mt-1 text-sm text-dark-light">Compara lo facturado, lo cobrado y lo que sigue pendiente.</p>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financialChartData} barSize={46}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value) => `${currency} ${(value / 1000).toFixed(0)}k`}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value, currency)}
                  cursor={{ fill: 'rgba(255, 209, 0, 0.08)' }}
                />
                <Bar dataKey="value" radius={[16, 16, 0, 0]}>
                  {financialChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border-2 border-primary-500/15 bg-white p-6 shadow-md">
          <div className="mb-5">
            <h2 className="text-lg font-black text-dark-DEFAULT">Carga operativa</h2>
            <p className="mt-1 text-sm text-dark-light">Visualiza qué tan completo está tu flujo comercial.</p>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={operationsChartData} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="billifyOperations" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#FFD100" stopOpacity={0.9} />
                    <stop offset="95%" stopColor="#FFD100" stopOpacity={0.08} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
                <Tooltip />
                <Area type="monotone" dataKey="value" stroke="#202020" strokeWidth={3} fill="url(#billifyOperations)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <div className="rounded-2xl border-2 border-primary-500/15 bg-white p-6 shadow-md">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-dark-DEFAULT">Facturas recientes</h2>
              <p className="mt-1 text-sm text-dark-light">Últimos movimientos registrados en esta empresa.</p>
            </div>
            <button
              onClick={() => navigate('/app/facturas')}
              className="text-sm font-bold text-primary-700 transition hover:text-dark-DEFAULT"
            >
              Ver todo
            </button>
          </div>

          {recentInvoices.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-10 text-center">
              <FileText className="mx-auto mb-4 h-12 w-12 text-dark-light opacity-60" />
              <p className="font-semibold text-dark-DEFAULT">Aún no hay facturas registradas</p>
              <button
                onClick={() => navigate('/app/facturas')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
              >
                <Plus className="h-5 w-5" />
                <span>Crear primera factura</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {recentInvoices.map((invoice) => (
                <button
                  key={invoice.id}
                  onClick={() => navigate('/app/facturas')}
                  className="flex w-full items-center justify-between gap-4 rounded-2xl border border-primary-500/10 bg-primary-50/60 p-4 text-left transition hover:border-primary-500 hover:bg-primary-50"
                >
                  <div>
                    <p className="font-bold text-dark-DEFAULT">{invoice.invoice_number}</p>
                    <p className="mt-1 text-sm text-dark-light">{invoice.customers?.name || 'Cliente no disponible'}</p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-dark-light">
                      {formatDate(invoice.issue_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-dark-DEFAULT">{formatCurrency(invoice.total || 0, currency)}</p>
                    <span className={`mt-2 inline-flex rounded-full border px-3 py-1 text-xs font-bold ${getStatusBadgeClass(invoice.status)}`}>
                      {formatInvoiceStatus(invoice.status)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border-2 border-primary-500/15 bg-white p-6 shadow-md">
          <div className="mb-5">
            <h2 className="text-lg font-black text-dark-DEFAULT">Acciones rápidas</h2>
            <p className="mt-1 text-sm text-dark-light">Atajos para seguir avanzando sin tener que buscar en el menú.</p>
          </div>

          <div className="grid gap-3">
            {[
              {
                label: 'Registrar cliente',
                description: 'Carga un cliente nuevo y prepáralo para facturar.',
                action: () => navigate('/app/clientes'),
                icon: Users,
              },
              {
                label: 'Registrar producto',
                description: 'Agrega productos o servicios al catálogo.',
                action: () => navigate('/app/productos'),
                icon: Package,
              },
              {
                label: 'Emitir factura',
                description: 'Crea una factura con cliente, ítems e ITBIS.',
                action: () => navigate('/app/facturas'),
                icon: FileText,
              },
              {
                label: 'Generar reporte',
                description: 'Descarga ventas, ingresos o reportes fiscales.',
                action: () => navigate('/app/reportes'),
                icon: FileSpreadsheet,
              },
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.action}
                className="flex items-center justify-between rounded-2xl border border-primary-500/10 bg-white p-4 text-left transition hover:border-primary-500 hover:shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-primary-50 p-3 text-primary-700">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-bold text-dark-DEFAULT">{item.label}</p>
                    <p className="mt-1 text-sm leading-6 text-dark-light">{item.description}</p>
                  </div>
                </div>
                <ArrowRight className="h-5 w-5 text-dark-light" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
