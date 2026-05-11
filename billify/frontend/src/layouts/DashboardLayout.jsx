import { useEffect, useMemo, useState } from 'react'
import { Outlet, Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Building2,
  ChevronRight,
  CreditCard,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  Users,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { useCompanyScope } from '../hooks/useCompanyScope'
import { preloadRoute } from '../routes/lazyScreens'
import { useAuthStore } from '../store/authStore'
import { formatWorkspaceRoleLabel } from '../utils/companyPermissions'
import { getStoredUserPreferences } from '../utils/userPreferences'

const buildNavigationSections = (isEnglish = false) => [
  {
    label: isEnglish ? 'Operations' : 'Operacion',
    items: [
      { name: isEnglish ? 'Overview' : 'Dashboard', href: '/app/dashboard', icon: LayoutDashboard, module: 'dashboard' },
      { name: isEnglish ? 'Invoices' : 'Facturas', href: '/app/facturas', icon: FileText, module: 'facturas' },
      { name: isEnglish ? 'Payments' : 'Pagos', href: '/app/pagos', icon: CreditCard, module: 'pagos' },
      { name: isEnglish ? 'Customers' : 'Clientes', href: '/app/clientes', icon: Users, module: 'clientes' },
      { name: isEnglish ? 'Products' : 'Productos', href: '/app/productos', icon: Package, module: 'productos' },
    ],
  },
  {
    label: isEnglish ? 'Control' : 'Control',
    items: [
      { name: isEnglish ? 'Companies' : 'Empresas', href: '/app/empresas', icon: Building2, module: 'empresas' },
      { name: isEnglish ? 'Reports' : 'Reportes', href: '/app/reportes', icon: BarChart3, module: 'reportes' },
    ],
  },
  {
    label: isEnglish ? 'System' : 'Sistema',
    items: [
      { name: isEnglish ? 'Settings' : 'Configuracion', href: '/app/configuracion', icon: Settings, module: 'configuracion' },
      { name: isEnglish ? 'Users' : 'Usuarios', href: '/app/usuarios', icon: Users, module: 'usuarios' },
    ],
  },
]

const buildRouteMeta = (isEnglish = false) => ({
  dashboard: {
    kicker: isEnglish ? 'Operations center' : 'Centro de operaciones',
    title: isEnglish ? 'Business overview' : 'Panorama general',
    description: isEnglish
      ? 'Monitor your company health across sales, cash flow, and daily execution.'
      : 'Supervisa la salud comercial, financiera y operativa de tu empresa.',
    ctaLabel: isEnglish ? 'Go to invoices' : 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  facturas: {
    kicker: isEnglish ? 'Sales cycle' : 'Ciclo de venta',
    title: isEnglish ? 'Invoice desk' : 'Mesa de facturacion',
    description: isEnglish
      ? 'Control documents, collections, PDFs, and delivery status by company.'
      : 'Controla comprobantes, estados de cobro, PDF y seguimiento por empresa.',
    ctaLabel: isEnglish ? 'Go to reports' : 'Ir a reportes',
    ctaHref: '/app/reportes',
  },
  clientes: {
    kicker: isEnglish ? 'Commercial relationship' : 'Relacion comercial',
    title: isEnglish ? 'Customer base' : 'Cartera de clientes',
    description: isEnglish
      ? 'Manage your customer base with a cleaner and more actionable workspace.'
      : 'Administra tu base de clientes con una vista mas limpia, util y accionable.',
    ctaLabel: isEnglish ? 'Go to invoices' : 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  productos: {
    kicker: isEnglish ? 'Commercial catalog' : 'Catalogo comercial',
    title: isEnglish ? 'Products and services' : 'Productos y servicios',
    description: isEnglish
      ? 'Keep your catalog ready to invoice, collect, and report without friction.'
      : 'Mantiene un catalogo listo para facturar, cobrar y reportar sin friccion.',
    ctaLabel: isEnglish ? 'Go to invoices' : 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  empresas: {
    kicker: isEnglish ? 'Business context' : 'Contexto empresarial',
    title: isEnglish ? 'Companies and structure' : 'Empresas y estructura',
    description: isEnglish
      ? 'Manage entities, branches, and team access from a single control view.'
      : 'Gestiona entidades, sucursales y equipo desde una sola vista de control.',
    ctaLabel: isEnglish ? 'Go to settings' : 'Ir a configuracion',
    ctaHref: '/app/configuracion',
  },
  pagos: {
    kicker: isEnglish ? 'Accounts receivable' : 'Cuentas por cobrar',
    title: isEnglish ? 'Collections and reconciliation' : 'Cobros y conciliacion',
    description: isEnglish
      ? 'Record payments, reduce outstanding balances, and keep cash flow current.'
      : 'Registra pagos, reduce deuda pendiente y mantiene tu flujo al dia.',
    ctaLabel: isEnglish ? 'Go to invoices' : 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  reportes: {
    kicker: isEnglish ? 'Analytics and compliance' : 'Analitica y cumplimiento',
    title: isEnglish ? 'Decision-ready reports' : 'Reportes listos para decision',
    description: isEnglish
      ? 'Generate sales, revenue, and operational cuts in downloadable formats.'
      : 'Genera cortes de ventas, ingresos y desempeno operativo con formato descargable.',
    ctaLabel: isEnglish ? 'Back to dashboard' : 'Volver al dashboard',
    ctaHref: '/app/dashboard',
  },
  configuracion: {
    kicker: isEnglish ? 'Preferences and control' : 'Preferencias y control',
    title: isEnglish ? 'System settings' : 'Ajustes del sistema',
    description: isEnglish
      ? 'Centralize currency, email, appearance, and operating preferences.'
      : 'Centraliza moneda, correo, apariencia y parametros operativos.',
    ctaLabel: isEnglish ? 'Go to companies' : 'Ir a empresas',
    ctaHref: '/app/empresas',
  },
  usuarios: {
    kicker: isEnglish ? 'Access and permissions' : 'Permisos y acceso',
    title: isEnglish ? 'User management' : 'Gestion de usuarios',
    description: isEnglish
      ? 'Manage access, roles, and security for your team.'
      : 'Administra acceso, roles y seguridad para el equipo de trabajo.',
    ctaLabel: isEnglish ? 'Go to dashboard' : 'Ir a dashboard',
    ctaHref: '/app/dashboard',
  },
})

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => !getStoredUserPreferences().sidebar_collapsed)
  const [language, setLanguage] = useState(() => getStoredUserPreferences().language || 'es-DO')
  const [isSigningOut, setIsSigningOut] = useState(false)
  const { user, signOut } = useAuthStore()
  const {
    companies,
    activeCompany,
    activeCompanyId,
    activeCompanyRole,
    canAccessModule,
    hasCompanies,
    hasCompanyAdminAccess,
    isSuperAdmin,
    needsCompanyOnboarding,
    setActiveCompanyId,
  } = useCompanyScope()
  const navigate = useNavigate()
  const location = useLocation()
  const isEnglish = language === 'en-US'
  const navigationSections = useMemo(() => buildNavigationSections(isEnglish), [isEnglish])
  const routeMeta = useMemo(() => buildRouteMeta(isEnglish), [isEnglish])

  const currentSegment = useMemo(() => {
    const pathParts = location.pathname.split('/').filter(Boolean)
    return pathParts[1] || 'dashboard'
  }, [location.pathname])

  const visibleNavigationSections = useMemo(
    () =>
      navigationSections
        .map((section) => ({
          ...section,
          items: section.items.filter((item) => {
            if (item.module === 'usuarios') return isSuperAdmin
            if (item.module === 'empresas') return needsCompanyOnboarding || hasCompanyAdminAccess
            return canAccessModule(item.module)
          }),
        }))
        .filter((section) => section.items.length > 0),
    [canAccessModule, hasCompanyAdminAccess, isSuperAdmin, navigationSections, needsCompanyOnboarding]
  )

  const currentMeta = routeMeta[currentSegment] || routeMeta.dashboard
  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() ||
    user?.email?.split('@')[0] ||
    (isEnglish ? 'User' : 'Usuario')
  const workspaceTitle = activeCompany?.legal_name || (needsCompanyOnboarding
    ? (isEnglish ? 'Set up your first company' : 'Configura tu primera empresa')
    : (isEnglish ? 'No active company' : 'Sin empresa activa'))
  const workspaceRoleLabel = formatWorkspaceRoleLabel(activeCompanyRole, isSuperAdmin)

  useEffect(() => {
    const handlePreferenceChange = (event) => {
      const preferences = event.detail || getStoredUserPreferences()
      setSidebarOpen(!preferences.sidebar_collapsed)
      setLanguage(preferences.language || 'es-DO')
    }

    window.addEventListener('billify:user-preferences', handlePreferenceChange)
    return () => window.removeEventListener('billify:user-preferences', handlePreferenceChange)
  }, [])

  useEffect(() => {
    setSidebarOpen((wasOpen) => (window.innerWidth >= 1024 ? wasOpen : false))
  }, [location.pathname])

  const handleLogout = async () => {
    if (isSigningOut) return

    setIsSigningOut(true)
    try {
      await signOut()
      toast.success(isEnglish ? 'Signed out successfully' : 'Sesion cerrada correctamente')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error(isEnglish ? 'Could not sign out' : 'Error al cerrar sesion')
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="billify-shell min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[228px] transform overflow-hidden border-r border-primary-500/15 text-white transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          backgroundColor: '#1f1f1f',
          backgroundImage:
            'radial-gradient(circle at top left, rgba(255,209,0,0.14), transparent 26%)',
          boxShadow: '18px 0 48px -28px rgba(0,0,0,0.55)',
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02)_0%,transparent_24%)]" />
        <div className="relative flex h-full flex-col">
          <div className="border-b border-white/10 px-5 pb-4 pt-5">
            <div className="relative flex items-center justify-center">
              <Link to="/app/dashboard" className="flex min-w-0 items-center justify-center rounded-[20px] px-3 py-2">
                <img
                  src="/branding/billify-logow.png"
                  alt="Billify"
                  className="h-16 w-auto max-w-[176px] object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.28)]"
                  onError={(event) => {
                    event.currentTarget.style.display = 'none'
                    event.currentTarget.nextElementSibling.style.display = 'block'
                  }}
                />
                <span className="billify-display hidden truncate text-[1.72rem] font-bold text-white">Billify</span>
              </Link>
              <button
                onClick={() => setSidebarOpen(false)}
                className="absolute right-0 rounded-2xl border border-white/15 bg-white/10 p-2 text-white/80 transition hover:border-primary-500/45 hover:text-white lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {hasCompanies ? (
              <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.04] px-3.5 py-3">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-200/60">
                  {isEnglish ? 'Active workspace' : 'Workspace activo'}
                </p>
                <p className="mt-2 truncate text-[13px] font-bold text-white">{workspaceTitle}</p>
                <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-primary-200/72">
                  {workspaceRoleLabel}
                </p>
              </div>
            ) : (
              <div className="mt-4 rounded-[18px] border border-white/10 bg-white/[0.04] px-3.5 py-3.5">
                <p className="text-[10px] font-black uppercase tracking-[0.22em] text-primary-200/60">
                  {isEnglish ? 'First step' : 'Primer paso'}
                </p>
                <p className="mt-2 text-[12px] leading-5 text-primary-100/72">
                  {isEnglish
                    ? 'Create your first company to unlock the rest of the workspace.'
                    : 'Crea tu primera empresa para activar el resto del panel.'}
                </p>
                <button
                  onClick={() => navigate('/app/empresas', { state: { openCreateCompany: true } })}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-4 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
                >
                  <Building2 className="h-4 w-4" />
                  <span>{isEnglish ? 'Create company' : 'Crear empresa'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="scrollbar-hide flex-1 overflow-y-auto px-4 py-4">
            {visibleNavigationSections.map((section) => (
              <div key={section.label} className="mb-5">
                <p className="px-2 text-[11px] font-black uppercase tracking-[0.24em] text-primary-200/72">
                  {section.label}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {section.items.map((item) => (
                    <NavLink
                      key={item.href}
                      to={item.href}
                      onMouseEnter={() => preloadRoute(item.href)}
                      onFocus={() => preloadRoute(item.href)}
                      className={({ isActive }) =>
                        `group flex items-center justify-between rounded-2xl px-3 py-2.25 text-[13px] font-semibold transition ${
                          isActive
                            ? 'bg-primary-500 text-dark-DEFAULT shadow-[0_18px_34px_-18px_rgba(255,209,0,0.82)]'
                            : 'text-white/92 hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <div className="flex items-center gap-3">
                            <div
                              className={`rounded-xl p-2 ${
                                isActive ? 'bg-white/35 text-dark-DEFAULT' : 'bg-white/10 text-white/88 group-hover:bg-white/15 group-hover:text-white'
                              }`}
                            >
                              <item.icon className="h-4 w-4" />
                            </div>
                            <span>{item.name}</span>
                          </div>
                          <ChevronRight className={`h-4 w-4 ${isActive ? 'text-dark-DEFAULT/80' : 'text-white/45 group-hover:text-white/80'}`} />
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-white/10 px-4 pb-4 pt-3.5">
            <div className="rounded-[20px] border border-white/12 bg-[#262626] p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="mb-3 flex items-center gap-3">
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={displayName}
                    className="h-9 w-9 rounded-2xl border border-primary-500/25 object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-500 font-black text-dark-DEFAULT">
                    {(displayName || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-white">{displayName}</p>
                  <p className="truncate text-[11px] uppercase tracking-[0.18em] text-primary-200/70">{workspaceRoleLabel}</p>
                </div>
              </div>
              <div className="grid gap-2">
                <button
                  onClick={handleLogout}
                  disabled={isSigningOut}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-500 px-4 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isSigningOut ? (isEnglish ? 'Signing out...' : 'Cerrando sesion...') : (isEnglish ? 'Sign out' : 'Cerrar sesion')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className={`transition-all duration-300 ${sidebarOpen ? 'lg:pl-[228px]' : 'lg:pl-0'}`}>
        <header className="sticky top-0 z-30 border-b border-primary-500/10 bg-white/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1820px] items-center justify-between gap-4 px-4 py-3 sm:px-5 lg:px-6">
            <div className="flex min-w-0 items-start gap-4">
              <button
                onClick={() => setSidebarOpen((open) => !open)}
                className="rounded-2xl border border-primary-500/15 bg-white px-3 py-3 text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-black uppercase tracking-[0.24em] text-primary-700">
                  {currentMeta.kicker}
                </p>
                <h1 className="billify-display mt-1 text-[1.52rem] font-bold text-dark-DEFAULT sm:text-[1.88rem]">
                  {currentMeta.title}
                </h1>
                <p className="mt-1 max-w-3xl text-[12px] leading-5 text-dark-light">
                  {currentMeta.description}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              {hasCompanies ? (
                <div className="rounded-2xl border border-primary-500/15 bg-white px-3.5 py-2.5 text-left shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">{isEnglish ? 'Active company' : 'Empresa activa global'}</p>
                  <div className="relative mt-2 min-w-[226px]">
                    <select
                      value={activeCompanyId || ''}
                      onChange={(event) => setActiveCompanyId(event.target.value)}
                      className="billify-select py-2.5 pr-12 text-[12.5px] font-semibold"
                    >
                      {companies.map((company) => (
                        <option key={company.id} value={company.id}>
                          {company.legal_name} · {company.is_owner ? 'Propietario' : formatWorkspaceRoleLabel(company.my_role)}
                        </option>
                      ))}
                    </select>
                    <ChevronRight className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-dark-light" />
                  </div>
                </div>
              ) : null}
              {hasCompanies ? (
                <div className="rounded-2xl border border-primary-500/15 bg-white px-3.5 py-2.5 text-left shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">{isEnglish ? 'Active role' : 'Rol activo'}</p>
                  <p className="mt-1 text-[13px] font-semibold text-dark-DEFAULT">{workspaceRoleLabel}</p>
                </div>
              ) : null}
              <div className="rounded-2xl border border-primary-500/15 bg-white px-3.5 py-2.5 text-right shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">{isEnglish ? 'Today' : 'Hoy'}</p>
                <p className="mt-1 text-[13px] font-semibold text-dark-DEFAULT">
                  {new Date().toLocaleDateString(language, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
              </div>
              <button
                onClick={() => navigate(currentMeta.ctaHref)}
                onMouseEnter={() => preloadRoute(currentMeta.ctaHref)}
                onFocus={() => preloadRoute(currentMeta.ctaHref)}
                disabled={!canAccessModule(currentMeta.ctaHref.split('/').filter(Boolean)[1] || 'dashboard')}
                className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-3.5 py-2.5 text-[13px] font-bold text-dark-DEFAULT transition hover:bg-primary-600"
              >
                <span>{currentMeta.ctaLabel}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="border-b border-primary-500/10 bg-white px-4 py-3 lg:hidden sm:px-6">
          <div className="mx-auto max-w-[1600px]">
            {hasCompanies ? (
              <div className="rounded-2xl border border-primary-500/15 bg-primary-50/80 p-4">
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">{isEnglish ? 'Active company' : 'Empresa activa global'}</p>
                <div className="relative mt-3">
                  <select
                    value={activeCompanyId || ''}
                    onChange={(event) => setActiveCompanyId(event.target.value)}
                    className="billify-select pr-12 text-[13px] font-semibold"
                  >
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.legal_name}
                      </option>
                    ))}
                  </select>
                  <ChevronRight className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-dark-light" />
                </div>
                <p className="mt-2 text-xs leading-5 text-dark-light">
                  {isEnglish
                    ? 'This company is used across the whole workspace until you switch context.'
                    : 'Esta empresa se usa en todo el panel mientras no cambies de contexto.'}
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-primary-500/15 bg-primary-50/80 p-4">
                <p className="text-sm font-semibold text-dark-DEFAULT">Todavía no tienes empresa activa.</p>
                <button
                  onClick={() => navigate('/app/empresas', { state: { openCreateCompany: true } })}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT"
                >
                  <Building2 className="h-4 w-4" />
                  <span>{isEnglish ? 'Create company' : 'Crear empresa'}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <main className="px-4 py-5 sm:px-5 lg:px-6">
          <div className="mx-auto max-w-[1820px]">
            <Outlet />
          </div>
        </main>
      </div>

      {sidebarOpen ? (
        <button
          type="button"
          aria-label="Cerrar menú lateral"
          className="fixed inset-0 z-40 bg-[#202020]/45 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}
    </div>
  )
}
