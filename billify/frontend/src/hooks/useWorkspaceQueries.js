import { useQuery } from '@tanstack/react-query'

import { clientesApi, facturasApi, pagosApi, productosApi, sucursalesApi } from './useApi'
import {
  getReportById,
  getReportCatalog,
  getReportHistory,
  getReportStats,
} from '../services/reportService'

const normalizeCompanyId = (companyId) => {
  const normalized = Number(companyId)
  return Number.isFinite(normalized) ? normalized : null
}

const compactFilters = (filters = {}) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== '')
  )

const keepPreviousCompanyData = (companyId) => (previousData, previousQuery) =>
  previousQuery?.queryKey?.[2] === normalizeCompanyId(companyId) ? previousData : undefined

const ensureSuccess = (result, fallbackMessage) => {
  if (!result?.success) {
    throw new Error(result?.error || fallbackMessage)
  }

  return result
}

const emptyDashboardOverview = {
  invoices: {},
  customers: {},
  products: {},
  payments: {},
}

export const workspaceQueryKeys = {
  dashboard: (companyId) => ['workspace', 'dashboard', normalizeCompanyId(companyId)],
  invoices: {
    company: (companyId) => ['workspace', 'invoices', normalizeCompanyId(companyId)],
    workspace: (companyId, filters = {}) => [
      'workspace',
      'invoices',
      normalizeCompanyId(companyId),
      'workspace',
      compactFilters(filters),
    ],
    catalogs: (companyId) => ['workspace', 'invoices', normalizeCompanyId(companyId), 'catalogs'],
    detail: (invoiceId) => ['workspace', 'invoices', 'detail', Number(invoiceId)],
  },
  customers: {
    company: (companyId) => ['workspace', 'customers', normalizeCompanyId(companyId)],
    list: (companyId, filters = {}) => [
      'workspace',
      'customers',
      normalizeCompanyId(companyId),
      'list',
      compactFilters(filters),
    ],
  },
  products: {
    company: (companyId) => ['workspace', 'products', normalizeCompanyId(companyId)],
    workspace: (companyId) => ['workspace', 'products', normalizeCompanyId(companyId), 'workspace'],
    categories: ['workspace', 'products', 'categories'],
  },
  payments: {
    company: (companyId) => ['workspace', 'payments', normalizeCompanyId(companyId)],
    overview: (companyId) => ['workspace', 'payments', normalizeCompanyId(companyId), 'overview'],
    list: (companyId, filters = {}) => [
      'workspace',
      'payments',
      normalizeCompanyId(companyId),
      'list',
      compactFilters(filters),
    ],
  },
  reports: {
    catalog: ['workspace', 'reports', 'catalog'],
    company: (companyId) => ['workspace', 'reports', normalizeCompanyId(companyId)],
    overview: (companyId, filters = {}) => [
      'workspace',
      'reports',
      normalizeCompanyId(companyId),
      'overview',
      compactFilters(filters),
    ],
    filters: (companyId) => ['workspace', 'reports', normalizeCompanyId(companyId), 'filters'],
    detail: (reportId) => ['workspace', 'reports', 'detail', Number(reportId)],
  },
}

export const useDashboardOverviewQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [
        invoicesStatsResult,
        customersStatsResult,
        productsStatsResult,
        paymentsStatsResult,
        invoicesResult,
      ] = await Promise.all([
        facturasApi.getStats(normalizedCompanyId),
        clientesApi.getStats(normalizedCompanyId),
        productosApi.getStats(normalizedCompanyId),
        pagosApi.getStats(normalizedCompanyId),
        facturasApi.getAll(normalizedCompanyId, { limit: 6 }),
      ])

      const invoicesStats = ensureSuccess(invoicesStatsResult, 'Error al cargar facturas').data || {}
      const customersStats = ensureSuccess(customersStatsResult, 'Error al cargar clientes').data || {}
      const productsStats = ensureSuccess(productsStatsResult, 'Error al cargar productos').data || {}
      const paymentsStats = ensureSuccess(paymentsStatsResult, 'Error al cargar pagos').data || {}
      const recentInvoices = ensureSuccess(invoicesResult, 'Error al cargar actividad reciente').data || []

      return {
        overview: {
          invoices: invoicesStats,
          customers: customersStats,
          products: productsStats,
          payments: paymentsStats,
        },
        recentInvoices,
      }
    },
    initialData: {
      overview: emptyDashboardOverview,
      recentInvoices: [],
    },
  })
}

export const useInvoicesWorkspaceQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.invoices.workspace(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [invoicesResult, statsResult, branchesResult] = await Promise.all([
        facturasApi.getAll(normalizedCompanyId, normalizedFilters),
        facturasApi.getStats(normalizedCompanyId),
        sucursalesApi.getByCompany(normalizedCompanyId),
      ])

      return {
        invoices: ensureSuccess(invoicesResult, 'Error al cargar facturas').data || [],
        stats: ensureSuccess(statsResult, 'Error al cargar indicadores').data || {},
        branches: ensureSuccess(branchesResult, 'Error al cargar sucursales').data || [],
      }
    },
    initialData: {
      invoices: [],
      stats: {},
      branches: [],
    },
  })
}

export const useInvoiceCatalogsQuery = (companyId, { enabled = true } = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId) && enabled,
    staleTime: 10 * 60 * 1000,
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [customersResult, productsResult, branchesResult] = await Promise.all([
        clientesApi.getAll(normalizedCompanyId),
        productosApi.getAll(normalizedCompanyId),
        sucursalesApi.getByCompany(normalizedCompanyId),
      ])

      return {
        customers: ensureSuccess(customersResult, 'Error al cargar clientes').data || [],
        products: ensureSuccess(productsResult, 'Error al cargar productos').data || [],
        branches: ensureSuccess(branchesResult, 'Error al cargar sucursales').data || [],
      }
    },
    initialData: {
      customers: [],
      products: [],
      branches: [],
    },
  })
}

export const useCustomersWorkspaceQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.customers.list(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const result = await clientesApi.getAll(normalizedCompanyId, normalizedFilters)
      const payload = ensureSuccess(result, 'Error al cargar clientes')

      return {
        customers: payload.data || [],
        stats: payload.stats || { total: 0, individuals: 0, companies: 0 },
      }
    },
    initialData: {
      customers: [],
      stats: { total: 0, individuals: 0, companies: 0 },
    },
  })
}

export const useProductsWorkspaceQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.products.workspace(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const [productsResult, categoriesResult, statsResult] = await Promise.all([
        productosApi.getAll(normalizedCompanyId),
        productosApi.getCategories(),
        productosApi.getStats(normalizedCompanyId),
      ])

      const stats = ensureSuccess(statsResult, 'Error al cargar indicadores').data || {}

      return {
        products: ensureSuccess(productsResult, 'Error al cargar productos').data || [],
        categories: ensureSuccess(categoriesResult, 'Error al cargar categorías').data || [],
        stats: {
          total: stats.total_products || 0,
          productos: stats.physical_products || 0,
          servicios: stats.services || 0,
          valor_total: stats.inventory_value || 0,
          stock_bajo: stats.low_stock || 0,
        },
      }
    },
    initialData: {
      products: [],
      categories: [],
      stats: {
        total: 0,
        productos: 0,
        servicios: 0,
        valor_total: 0,
        stock_bajo: 0,
      },
    },
  })
}

export const usePaymentsOverviewQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.payments.overview(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [statsResult, receivablesResult] = await Promise.all([
        pagosApi.getStats(normalizedCompanyId),
        pagosApi.getReceivables(normalizedCompanyId),
      ])

      return {
        stats: ensureSuccess(statsResult, 'Error al cargar resumen de pagos').data || {},
        receivables: ensureSuccess(receivablesResult, 'Error al cargar balances pendientes').data || [],
      }
    },
    initialData: {
      stats: {},
      receivables: [],
    },
  })
}

export const usePaymentsListQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.payments.list(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const result = await pagosApi.getAll(normalizedCompanyId, normalizedFilters)
      return ensureSuccess(result, 'Error al cargar pagos').data || []
    },
    initialData: [],
  })
}

export const useReportsCatalogQuery = () =>
  useQuery({
    queryKey: workspaceQueryKeys.reports.catalog,
    staleTime: 30 * 60 * 1000,
    queryFn: async () => {
      const result = await getReportCatalog()
      return ensureSuccess(result, 'Error al cargar el catálogo de reportes').data || []
    },
    initialData: [],
  })

export const useReportsOverviewQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.reports.overview(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [statsResult, historyResult] = await Promise.all([
        getReportStats(normalizedCompanyId, normalizedFilters),
        getReportHistory(normalizedCompanyId, 12),
      ])

      return {
        stats: ensureSuccess(statsResult, 'Error al cargar métricas').data || {},
        history: ensureSuccess(historyResult, 'Error al cargar historial').data || [],
      }
    },
    initialData: {
      stats: {},
      history: [],
    },
  })
}

export const useReportFiltersQuery = (companyId, { enabled = true } = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.reports.filters(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId) && enabled,
    staleTime: 10 * 60 * 1000,
    placeholderData: keepPreviousCompanyData(normalizedCompanyId),
    queryFn: async () => {
      const [customersResult, branchesResult] = await Promise.all([
        clientesApi.getAll(normalizedCompanyId),
        sucursalesApi.getByCompany(normalizedCompanyId),
      ])

      return {
        customers: ensureSuccess(customersResult, 'Error al cargar clientes').data || [],
        branches: ensureSuccess(branchesResult, 'Error al cargar sucursales').data || [],
      }
    },
    initialData: {
      customers: [],
      branches: [],
    },
  })
}

export const fetchInvoiceDetailQuery = (queryClient, invoiceId) =>
  queryClient.fetchQuery({
    queryKey: workspaceQueryKeys.invoices.detail(invoiceId),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const result = await facturasApi.getById(invoiceId)
      return ensureSuccess(result, 'Error al cargar detalle de factura').data
    },
  })

export const fetchReportDetailQuery = (queryClient, reportId) =>
  queryClient.fetchQuery({
    queryKey: workspaceQueryKeys.reports.detail(reportId),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const result = await getReportById(reportId)
      return ensureSuccess(result, 'Error al cargar el reporte').data
    },
  })

export const invalidateInvoiceWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.payments.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
  ])
}

export const invalidateCustomerWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.customers.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.filters(normalizedCompanyId) }),
  ])
}

export const invalidateProductWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.products.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
  ])
}

export const invalidatePaymentWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.payments.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
  ])
}

export const invalidateReportWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) })
}
