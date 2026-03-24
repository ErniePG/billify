import { useEffect, useState } from 'react'
import { Outlet, Link, useNavigate } from 'react-router-dom'
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Package, 
  Building2, 
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Menu,
  X,
  ChevronDown
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'
import { getStoredUserPreferences } from '../utils/userPreferences'

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => !getStoredUserPreferences().sidebar_collapsed)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const { user, signOut } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    try {
      await signOut()
      toast.success('Sesión cerrada correctamente')
      navigate('/login')
    } catch (error) {
      toast.error('Error al cerrar sesión')
    }
  }

  useEffect(() => {
    const handlePreferenceChange = (event) => {
      const preferences = event.detail || getStoredUserPreferences()
      setSidebarOpen(!preferences.sidebar_collapsed)
    }

    window.addEventListener('billify:user-preferences', handlePreferenceChange)
    return () => window.removeEventListener('billify:user-preferences', handlePreferenceChange)
  }, [])

  const navigation = [
    { name: 'Dashboard', href: '/app/dashboard', icon: LayoutDashboard },
    { name: 'Facturas', href: '/app/facturas', icon: FileText },
    { name: 'Clientes', href: '/app/clientes', icon: Users },
    { name: 'Productos', href: '/app/productos', icon: Package },
    { name: 'Empresas', href: '/app/empresas', icon: Building2 },
    { name: 'Pagos', href: '/app/pagos', icon: CreditCard },
    { name: 'Reportes', href: '/app/reportes', icon: BarChart3 },
    { name: 'Configuración', href: '/app/configuracion', icon: Settings },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-dark-DEFAULT border-r-4 border-primary-500 transform transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="flex items-center justify-between h-16 px-6 border-b-2 border-primary-500 bg-dark-light">
            <Link to="/app/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary-500 rounded-xl flex items-center justify-center shadow-lg">
                <span className="text-dark-DEFAULT font-bold text-2xl">B</span>
              </div>
              <span className="text-2xl font-bold text-white">Billify</span>
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-secondary-300 hover:text-white"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {navigation.map((item) => (
              <Link
                key={item.name}
                to={item.href}
                className="flex items-center px-4 py-3 text-sm font-semibold text-black rounded-xl hover:bg-dark-light hover:text-primary-500 transition-all group"
              >
                <item.icon className="h-5 w-5 mr-3 text-black group-hover:text-primary-500" />
                {item.name}
              </Link>
            ))}
          </nav>

          {/* User section */}
          <div className="border-t-2 border-primary-500 p-4 bg-dark-light">
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center justify-between w-full px-4 py-3 text-sm font-semibold text-white rounded-xl hover:bg-dark-DEFAULT transition-colors"
              >
                <div className="flex items-center">
  {user?.avatar_url ? (
    <img 
      src={user.avatar_url} 
      alt="Avatar" 
      className="w-10 h-10 rounded-full object-cover border-2 border-primary-500"
    />
  ) : (
    <div className="w-10 h-10 bg-primary-500 rounded-full flex items-center justify-center shadow-lg">
      <span className="text-dark-DEFAULT font-bold text-lg">
        {user?.first_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase()}
      </span>
    </div>
  )}
                  <div className="ml-3 text-left">
                    <p className="text-sm font-bold text-white truncate max-w-[120px]">
                      {user?.email}
                    </p>
                    <p className="text-xs text-primary-500">
                      {user?.user_metadata?.role || 'Usuario'}
                    </p>
                  </div>
                </div>
                <ChevronDown className="h-4 w-4 text-primary-500" />
              </button>

              {/* Dropdown menu */}
              {userMenuOpen && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-xl shadow-2xl border-2 border-primary-500 overflow-hidden">
                  <button
                    onClick={handleLogout}
                    className="flex items-center w-full px-4 py-3 text-sm text-dark-DEFAULT hover:bg-primary-50 transition-colors font-semibold"
                  >
                    <LogOut className="h-4 w-4 mr-3 text-primary-500" />
                    Cerrar Sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className={`transition-all duration-300 ${sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'}`}>
        {/* Top navbar */}
        <header className="h-16 bg-white border-b-2 border-primary-500 flex items-center justify-between px-6 shadow-sm">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="text-dark-light hover:text-dark-DEFAULT"
          >
            <Menu className="h-6 w-6" />
          </button>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-2">
              <div className="w-2 h-2 bg-primary-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-semibold text-dark-light">
                {new Date().toLocaleDateString('es-DO', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </span>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-6">
          <Outlet />
        </main>
      </div>

      {/* Overlay for mobile */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  )
}
