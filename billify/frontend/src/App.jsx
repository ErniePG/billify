import { useEffect } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import { useAuthStore } from './store/authStore'
import ProtectedRoute from './components/common/ProtectedRoute'
import { applyUserPreferences, getStoredUserPreferences } from './utils/userPreferences'

// Layouts
import DashboardLayout from './layouts/DashboardLayout'

// Pages - Auth
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage'
import ResetPasswordPage from './pages/auth/ResetPasswordPage'

// Pages - Public
import LandingPage from './pages/LandingPage'

// Pages - Usuarios/Roles
import UsuariosPage from './pages/usuarios/UsuariosPage'

// Pages - Dashboard
import DashboardPage from './pages/dashboard/DashboardPage'

// Pages - Clientes
import ClientesPage from './pages/clientes/ClientesPage'

// Pages - Facturas
import FacturasPage from './pages/facturas/FacturasPage'

// Pages - Productos
import ProductosPage from './pages/productos/ProductosPage'

// Pages - Empresas
import EmpresasPage from './pages/empresas/EmpresasPage'

// Pages - Pagos
import PagosPage from './pages/pagos/PagosPage'

// Pages - Reportes
import ReportesPage from './pages/reportes/ReportesPage'

// Pages - Configuracion
import ConfiguracionPage from './pages/configuracion/ConfiguracionPage'


// Pages - Error
import NotFoundPage from './pages/NotFoundPage'
import UnauthorizedPage from './pages/UnauthorizedPage'

// Configurar React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 5 * 60 * 1000, // 5 minutos
    },
  },
})

function App() {
  const { initialize } = useAuthStore()

  useEffect(() => {
    applyUserPreferences(getStoredUserPreferences())
    initialize()
  }, [initialize])

  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <Routes>

          {/* Landing Page */}
          <Route path="/" element={<LandingPage />} />

          {/* Rutas públicas */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          {/* Rutas protegidas */}
          <Route
            path="/app"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            
            <Route path="usuarios" element={<UsuariosPage />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="facturas" element={<FacturasPage />} />
            <Route path="clientes" element={<ClientesPage />} />
            <Route path="productos" element={<ProductosPage />} />
            <Route path="empresas" element={<EmpresasPage />} />
            <Route path="pagos" element={<PagosPage />} />
            <Route path="reportes" element={<ReportesPage />} />
            <Route path="configuracion" element={<ConfiguracionPage />} />
            
          </Route>

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes> 
      </Router>

      {/* Toast notifications */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#363636',
            color: '#fff',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#10b981',
              secondary: '#fff',
            },
          },
          error: {
            duration: 4000,
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </QueryClientProvider>
  )
}

export default App
