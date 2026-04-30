import { lazy } from 'react'

const createLazyScreen = (loader) => {
  const LazyScreen = lazy(loader)
  LazyScreen.preload = loader
  return LazyScreen
}

const loadDashboardLayout = () => import('../layouts/DashboardLayout')
const loadLandingPage = () => import('../pages/LandingPage')
const loadLoginPage = () => import('../pages/auth/LoginPage')
const loadRegisterPage = () => import('../pages/auth/RegisterPage')
const loadForgotPasswordPage = () => import('../pages/auth/ForgotPasswordPage')
const loadResetPasswordPage = () => import('../pages/auth/ResetPasswordPage')
const loadUnauthorizedPage = () => import('../pages/UnauthorizedPage')
const loadNotFoundPage = () => import('../pages/NotFoundPage')
const loadUsuariosPage = () => import('../pages/usuarios/UsuariosPage')
const loadDashboardPage = () => import('../pages/dashboard/DashboardPage')
const loadFacturasPage = () => import('../pages/facturas/FacturasPage')
const loadClientesPage = () => import('../pages/clientes/ClientesPage')
const loadProductosPage = () => import('../pages/productos/ProductosPage')
const loadEmpresasPage = () => import('../pages/empresas/EmpresasPage')
const loadPagosPage = () => import('../pages/pagos/PagosPage')
const loadReportesPage = () => import('../pages/reportes/ReportesPage')
const loadConfiguracionPage = () => import('../pages/configuracion/ConfiguracionPage')
const loadInvoiceVerificationPage = () => import('../pages/facturas/InvoiceVerificationPage')

export const DashboardLayoutScreen = createLazyScreen(loadDashboardLayout)
export const LandingPageScreen = createLazyScreen(loadLandingPage)
export const LoginPageScreen = createLazyScreen(loadLoginPage)
export const RegisterPageScreen = createLazyScreen(loadRegisterPage)
export const ForgotPasswordPageScreen = createLazyScreen(loadForgotPasswordPage)
export const ResetPasswordPageScreen = createLazyScreen(loadResetPasswordPage)
export const UnauthorizedPageScreen = createLazyScreen(loadUnauthorizedPage)
export const NotFoundPageScreen = createLazyScreen(loadNotFoundPage)
export const UsuariosPageScreen = createLazyScreen(loadUsuariosPage)
export const DashboardPageScreen = createLazyScreen(loadDashboardPage)
export const FacturasPageScreen = createLazyScreen(loadFacturasPage)
export const ClientesPageScreen = createLazyScreen(loadClientesPage)
export const ProductosPageScreen = createLazyScreen(loadProductosPage)
export const EmpresasPageScreen = createLazyScreen(loadEmpresasPage)
export const PagosPageScreen = createLazyScreen(loadPagosPage)
export const ReportesPageScreen = createLazyScreen(loadReportesPage)
export const ConfiguracionPageScreen = createLazyScreen(loadConfiguracionPage)
export const InvoiceVerificationPageScreen = createLazyScreen(loadInvoiceVerificationPage)

export const routePreloaders = {
  '/': loadLandingPage,
  '/login': loadLoginPage,
  '/register': loadRegisterPage,
  '/forgot-password': loadForgotPasswordPage,
  '/reset-password': loadResetPasswordPage,
  '/unauthorized': loadUnauthorizedPage,
  '/app/dashboard': loadDashboardPage,
  '/app/facturas': loadFacturasPage,
  '/app/clientes': loadClientesPage,
  '/app/productos': loadProductosPage,
  '/app/empresas': loadEmpresasPage,
  '/app/pagos': loadPagosPage,
  '/app/reportes': loadReportesPage,
  '/app/configuracion': loadConfiguracionPage,
  '/app/usuarios': loadUsuariosPage,
}

export const preloadRoute = (href) => {
  const loader = routePreloaders[href]
  if (!loader) return
  void loader()
}
