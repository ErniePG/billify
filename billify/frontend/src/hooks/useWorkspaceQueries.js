import { useQuery } from '@tanstack/react-query'

import { clientesApi, dashboardApi, facturasApi, pagosApi, productosApi, sucursalesApi } from './useApi'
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

const withPreviousCompanyPlaceholder = (companyId, fallback) => (previousData, previousQuery) =>
  keepPreviousCompanyData(companyId)(previousData, previousQuery) ?? fallback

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

const WORKSPACE_QUERY_NAMESPACE = 'workspace:v2'

export const workspaceQueryKeys = {
  dashboard: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'dashboard', normalizeCompanyId(companyId)],
  invoices: {
    company: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'invoices', normalizeCompanyId(companyId)],
    workspace: (companyId, filters = {}) => [
      WORKSPACE_QUERY_NAMESPACE,
      'invoices',
      normalizeCompanyId(companyId),
      'workspace',
      compactFilters(filters),
    ],
    catalogs: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'invoices', normalizeCompanyId(companyId), 'catalogs'],
    detail: (invoiceId) => [WORKSPACE_QUERY_NAMESPACE, 'invoices', 'detail', Number(invoiceId)],
  },
  customers: {
    company: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'customers', normalizeCompanyId(companyId)],
    list: (companyId, filters = {}) => [
      WORKSPACE_QUERY_NAMESPACE,
      'customers',
      normalizeCompanyId(companyId),
      'list',
      compactFilters(filters),
    ],
  },
  products: {
    company: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'products', normalizeCompanyId(companyId)],
    workspace: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'products', normalizeCompanyId(companyId), 'workspace'],
    categories: [WORKSPACE_QUERY_NAMESPACE, 'products', 'categories'],
  },
  payments: {
    company: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'payments', normalizeCompanyId(companyId)],
    overview: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'payments', normalizeCompanyId(companyId), 'overview'],
    list: (companyId, filters = {}) => [
      WORKSPACE_QUERY_NAMESPACE,
      'payments',
      normalizeCompanyId(companyId),
      'list',
      compactFilters(filters),
    ],
  },
  reports: {
    catalog: [WORKSPACE_QUERY_NAMESPACE, 'reports', 'catalog'],
    company: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'reports', normalizeCompanyId(companyId)],
    overview: (companyId, filters = {}) => [
      WORKSPACE_QUERY_NAMESPACE,
      'reports',
      normalizeCompanyId(companyId),
      'overview',
      compactFilters(filters),
    ],
    filters: (companyId) => [WORKSPACE_QUERY_NAMESPACE, 'reports', normalizeCompanyId(companyId), 'filters'],
    detail: (reportId) => [WORKSPACE_QUERY_NAMESPACE, 'reports', 'detail', String(reportId)],
  },
}

export const useDashboardOverviewQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      overview: emptyDashboardOverview,
      recentInvoices: [],
    }),
    queryFn: async () => {
      const result = await dashboardApi.getOverview(normalizedCompanyId)
      return ensureSuccess(result, 'Error al cargar el resumen del dashboard').data || {
        overview: emptyDashboardOverview,
        recentInvoices: [],
      }
    },
  })
}

export const useInvoicesWorkspaceQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.invoices.workspace(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      invoices: [],
      stats: {},
      branches: [],
    }),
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
  })
}

export const useInvoiceCatalogsQuery = (companyId, { enabled = true } = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId) && enabled,
    staleTime: 10 * 60 * 1000,
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      customers: [],
      products: [],
      branches: [],
    }),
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
  })
}

export const useCustomersWorkspaceQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.customers.list(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      customers: [],
      stats: { total: 0, individuals: 0, companies: 0 },
    }),
    queryFn: async () => {
      const result = await clientesApi.getAll(normalizedCompanyId, normalizedFilters)
      const payload = ensureSuccess(result, 'Error al cargar clientes')

      return {
        customers: payload.data || [],
        stats: payload.stats || { total: 0, individuals: 0, companies: 0 },
      }
    },
  })
}

export const useProductsWorkspaceQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.products.workspace(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      products: [],
      categories: [],
      units: [],
      branches: [],
      stats: {
        total: 0,
        productos: 0,
        servicios: 0,
        valor_total: 0,
        stock_bajo: 0,
      },
    }),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const [productsResult, categoriesResult, unitsResult, statsResult, branchesResult] = await Promise.all([
        productosApi.getAll(normalizedCompanyId),
        productosApi.getCategories(normalizedCompanyId),
        productosApi.getUnits(normalizedCompanyId),
        productosApi.getStats(normalizedCompanyId),
        sucursalesApi.getByCompany(normalizedCompanyId),
      ])

      const stats = ensureSuccess(statsResult, 'Error al cargar indicadores').data || {}

      return {
        products: ensureSuccess(productsResult, 'Error al cargar productos').data || [],
        categories: ensureSuccess(categoriesResult, 'Error al cargar categorías').data || [],
        units: ensureSuccess(unitsResult, 'Error al cargar unidades').data || [],
        branches: ensureSuccess(branchesResult, 'Error al cargar sucursales').data || [],
        stats: {
          total: stats.total_products || 0,
          productos: stats.physical_products || 0,
          servicios: stats.services || 0,
          valor_total: stats.inventory_value || 0,
          stock_bajo: stats.low_stock || 0,
        },
      }
    },
  })
}

export const usePaymentsOverviewQuery = (companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.payments.overview(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      stats: {},
      receivables: [],
    }),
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
  })
}

export const usePaymentsListQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.payments.list(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, []),
    queryFn: async () => {
      const result = await pagosApi.getAll(normalizedCompanyId, normalizedFilters)
      return ensureSuccess(result, 'Error al cargar pagos').data || []
    },
  })
}

export const useReportsCatalogQuery = () =>
  useQuery({
    queryKey: workspaceQueryKeys.reports.catalog,
    staleTime: 30 * 60 * 1000,
    placeholderData: [],
    queryFn: async () => {
      const result = await getReportCatalog()
      return ensureSuccess(result, 'Error al cargar el catálogo de reportes').data || []
    },
  })

export const useReportsOverviewQuery = (companyId, filters = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)
  const normalizedFilters = compactFilters(filters)

  return useQuery({
    queryKey: workspaceQueryKeys.reports.overview(normalizedCompanyId, normalizedFilters),
    enabled: Boolean(normalizedCompanyId),
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      stats: {},
      history: [],
    }),
    queryFn: async () => {
      const [statsState, historyState] = await Promise.allSettled([
        getReportStats(normalizedCompanyId, normalizedFilters),
        getReportHistory(normalizedCompanyId, 12),
      ])

      if (statsState.status === 'rejected' && historyState.status === 'rejected') {
        throw statsState.reason || historyState.reason || new Error('Error al cargar reportes')
      }

      return {
        stats:
          statsState.status === 'fulfilled'
            ? ensureSuccess(statsState.value, 'Error al cargar métricas').data || {}
            : {},
        history:
          historyState.status === 'fulfilled'
            ? ensureSuccess(historyState.value, 'Error al cargar historial').data || []
            : [],
      }
    },
  })
}

export const useReportFiltersQuery = (companyId, { enabled = true } = {}) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  return useQuery({
    queryKey: workspaceQueryKeys.reports.filters(normalizedCompanyId),
    enabled: Boolean(normalizedCompanyId) && enabled,
    staleTime: 10 * 60 * 1000,
    placeholderData: withPreviousCompanyPlaceholder(normalizedCompanyId, {
      customers: [],
      branches: [],
    }),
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
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.products.categories }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
  ])
}

export const invalidateBranchWorkspace = async (queryClient, companyId) => {
  const normalizedCompanyId = normalizeCompanyId(companyId)

  await Promise.all([
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.dashboard(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.products.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.invoices.catalogs(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.payments.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.company(normalizedCompanyId) }),
    queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.reports.filters(normalizedCompanyId) }),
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
