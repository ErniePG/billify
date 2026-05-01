import { Suspense, useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './store/authStore'
import ProtectedRoute from './components/common/ProtectedRoute'
import RouteLoader from './components/common/RouteLoader'
import { useCompanyScope } from './hooks/useCompanyScope'
import { applyUserPreferences, getStoredUserPreferences } from './utils/userPreferences'
import {
  ClientesPageScreen,
  ConfiguracionPageScreen,
  DashboardLayoutScreen,
  DashboardPageScreen,
  EmpresasPageScreen,
  FacturasPageScreen,
  ForgotPasswordPageScreen,
  LandingPageScreen,
  LoginPageScreen,
  NotFoundPageScreen,
  PagosPageScreen,
  InvoiceVerificationPageScreen,
  RegisterPageScreen,
  ReportesPageScreen,
  ResetPasswordPageScreen,
  UnauthorizedPageScreen,
  UsuariosPageScreen,
  ProductosPageScreen,
} from './routes/lazyScreens'

// Configurar React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      retry: 1,
      staleTime: 5 * 60 * 1000,
      gcTime: 15 * 60 * 1000,
    },
  },
})

function WorkspaceRedirect({ target = '/app/dashboard' }) {
  const { user, loading } = useAuthStore()
  const { loadingCompanies, companiesInitialized, needsCompanyOnboarding } = useCompanyScope()

  if (loading || (user && (!companiesInitialized || (loadingCompanies && !needsCompanyOnboarding)))) {
    return <RouteLoader />
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <Navigate to={needsCompanyOnboarding ? '/app/empresas' : target} replace />
}

function App() {
  const { initialize } = useAuthStore()

  useEffect(() => {
    applyUserPreferences(getStoredUserPreferences())
    initialize()
  }, [initialize])

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleSchemeChange = () => {
      const preferences = getStoredUserPreferences()
      if (preferences.theme === 'system') {
        applyUserPreferences(preferences)
      }
    }

    mediaQuery.addEventListener?.('change', handleSchemeChange)
    return () => {
      mediaQuery.removeEventListener?.('change', handleSchemeChange)
    }
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Suspense fallback={<RouteLoader />}>
          <Routes>

            {/* Landing Page */}
            <Route path="/" element={<LandingPageScreen />} />

            {/* Rutas públicas */}
            <Route path="/login" element={<LoginPageScreen />} />
            <Route path="/register" element={<RegisterPageScreen />} />
            <Route path="/forgot-password" element={<ForgotPasswordPageScreen />} />
            <Route path="/reset-password" element={<ResetPasswordPageScreen />} />
            <Route path="/unauthorized" element={<UnauthorizedPageScreen />} />
            <Route path="/verificar/factura/:invoiceId/:verificationCode" element={<InvoiceVerificationPageScreen />} />

            {/* Redirects legacy */}
            <Route path="/dashboard" element={<WorkspaceRedirect target="/app/dashboard" />} />
            <Route path="/facturas" element={<WorkspaceRedirect target="/app/facturas" />} />
            <Route path="/clientes" element={<WorkspaceRedirect target="/app/clientes" />} />
            <Route path="/productos" element={<WorkspaceRedirect target="/app/productos" />} />
            <Route path="/empresas" element={<WorkspaceRedirect target="/app/empresas" />} />
            <Route path="/pagos" element={<WorkspaceRedirect target="/app/pagos" />} />
            <Route path="/reportes" element={<WorkspaceRedirect target="/app/reportes" />} />
            <Route path="/configuracion" element={<WorkspaceRedirect target="/app/configuracion" />} />
            <Route path="/usuarios" element={<WorkspaceRedirect target="/app/usuarios" />} />

            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <DashboardLayoutScreen />
                </ProtectedRoute>
              }
            >
              <Route index element={<WorkspaceRedirect />} />

              <Route
                path="usuarios"
                element={
                  <ProtectedRoute requireSuperAdmin>
                    <UsuariosPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="dashboard"
                element={
                  <ProtectedRoute requiredModule="dashboard">
                    <DashboardPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="facturas"
                element={
                  <ProtectedRoute requiredModule="facturas">
                    <FacturasPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="clientes"
                element={
                  <ProtectedRoute requiredModule="clientes">
                    <ClientesPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="productos"
                element={
                  <ProtectedRoute requiredModule="productos">
                    <ProductosPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="empresas"
                element={
                  <ProtectedRoute requiredModule="empresas" allowWithoutCompany>
                    <EmpresasPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="pagos"
                element={
                  <ProtectedRoute requiredModule="pagos">
                    <PagosPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="reportes"
                element={
                  <ProtectedRoute requiredModule="reportes">
                    <ReportesPageScreen />
                  </ProtectedRoute>
                }
              />
              <Route path="configuracion" element={<ConfiguracionPageScreen />} />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFoundPageScreen />} />
          </Routes>
        </Suspense>
      </Router>

      {/* Toast notifications */}
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#202020',
              color: '#fffef7',
              border: '1px solid rgba(255, 209, 0, 0.24)',
              borderRadius: '18px',
              boxShadow: '0 18px 34px -18px rgba(32, 32, 32, 0.45)',
            },
            success: {
              duration: 3000,
              style: {
                background: '#202020',
                color: '#fffef7',
              },
              iconTheme: {
                primary: '#10b981',
                secondary: '#fffef7',
              },
            },
            error: {
              duration: 4000,
              style: {
                background: '#202020',
                color: '#fffef7',
              },
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fffef7',
              },
            },
          }}
        />
    </QueryClientProvider>
  )
}

export default App
