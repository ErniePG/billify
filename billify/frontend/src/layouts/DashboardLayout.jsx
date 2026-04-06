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

const navigationSections = [
  {
    label: 'Operacion',
    items: [
      { name: 'Dashboard', href: '/app/dashboard', icon: LayoutDashboard, module: 'dashboard' },
      { name: 'Facturas', href: '/app/facturas', icon: FileText, module: 'facturas' },
      { name: 'Pagos', href: '/app/pagos', icon: CreditCard, module: 'pagos' },
      { name: 'Clientes', href: '/app/clientes', icon: Users, module: 'clientes' },
      { name: 'Productos', href: '/app/productos', icon: Package, module: 'productos' },
    ],
  },
  {
    label: 'Control',
    items: [
      { name: 'Empresas', href: '/app/empresas', icon: Building2, module: 'empresas' },
      { name: 'Reportes', href: '/app/reportes', icon: BarChart3, module: 'reportes' },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { name: 'Configuracion', href: '/app/configuracion', icon: Settings, module: 'configuracion' },
      { name: 'Usuarios', href: '/app/usuarios', icon: Users, module: 'usuarios' },
    ],
  },
]

const routeMeta = {
  dashboard: {
    kicker: 'Centro de operaciones',
    title: 'Panorama general',
    description: 'Supervisa la salud comercial, financiera y operativa de tu empresa.',
    ctaLabel: 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  facturas: {
    kicker: 'Ciclo de venta',
    title: 'Mesa de facturacion',
    description: 'Controla comprobantes, estados de cobro, PDF y seguimiento por empresa.',
    ctaLabel: 'Ir a reportes',
    ctaHref: '/app/reportes',
  },
  clientes: {
    kicker: 'Relacion comercial',
    title: 'Cartera de clientes',
    description: 'Administra tu base de clientes con una vista mas limpia, util y accionable.',
    ctaLabel: 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  productos: {
    kicker: 'Catalogo comercial',
    title: 'Productos y servicios',
    description: 'Mantiene un catalogo listo para facturar, cobrar y reportar sin friccion.',
    ctaLabel: 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  empresas: {
    kicker: 'Contexto empresarial',
    title: 'Empresas y estructura',
    description: 'Gestiona entidades, sucursales y equipo desde una sola vista de control.',
    ctaLabel: 'Ir a configuracion',
    ctaHref: '/app/configuracion',
  },
  pagos: {
    kicker: 'Cuentas por cobrar',
    title: 'Cobros y conciliacion',
    description: 'Registra pagos, reduce deuda pendiente y mantiene tu flujo al dia.',
    ctaLabel: 'Ir a facturas',
    ctaHref: '/app/facturas',
  },
  reportes: {
    kicker: 'Analitica y cumplimiento',
    title: 'Reportes listos para decision',
    description: 'Genera cortes de ventas, ingresos y fiscalidad con formato descargable.',
    ctaLabel: 'Volver al dashboard',
    ctaHref: '/app/dashboard',
  },
  configuracion: {
    kicker: 'Preferencias y control',
    title: 'Ajustes del sistema',
    description: 'Centraliza moneda, correo, apariencia y parametros operativos.',
    ctaLabel: 'Ir a empresas',
    ctaHref: '/app/empresas',
  },
  usuarios: {
    kicker: 'Permisos y acceso',
    title: 'Gestion de usuarios',
    description: 'Administra acceso, roles y seguridad para el equipo de trabajo.',
    ctaLabel: 'Ir a dashboard',
    ctaHref: '/app/dashboard',
  },
}

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => !getStoredUserPreferences().sidebar_collapsed)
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
    [canAccessModule, hasCompanyAdminAccess, isSuperAdmin, needsCompanyOnboarding]
  )

  const currentMeta = routeMeta[currentSegment] || routeMeta.dashboard
  const displayName =
    [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim() ||
    user?.email?.split('@')[0] ||
    'Usuario'
  const workspaceTitle = activeCompany?.legal_name || (needsCompanyOnboarding ? 'Configura tu primera empresa' : 'Sin empresa activa')
  const workspaceRoleLabel = formatWorkspaceRoleLabel(activeCompanyRole, isSuperAdmin)

  useEffect(() => {
    const handlePreferenceChange = (event) => {
      const preferences = event.detail || getStoredUserPreferences()
      setSidebarOpen(!preferences.sidebar_collapsed)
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
      toast.success('Sesion cerrada correctamente')
      navigate('/login', { replace: true })
    } catch (error) {
      toast.error('Error al cerrar sesion')
    } finally {
      setIsSigningOut(false)
    }
  }

  return (
    <div className="billify-shell min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[264px] transform overflow-hidden border-r border-primary-500/15 text-white transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{
          backgroundColor: '#202020',
          backgroundImage:
            'radial-gradient(circle at top, rgba(255,209,0,0.16), transparent 30%), linear-gradient(180deg, #292929 0%, #202020 42%, #171717 100%)',
          boxShadow: '18px 0 48px -28px rgba(0,0,0,0.55)',
        }}
      >
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.02)_0%,transparent_24%)]" />
        <div className="relative flex h-full flex-col">
          <div className="border-b border-white/10 px-5 pb-4 pt-5">
            <div className="flex items-start justify-between gap-4">
              <Link to="/app/dashboard" className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-[18px] border border-primary-500/15 bg-white/5 shadow-[0_14px_32px_-24px_rgba(255,209,0,0.65)]">
                  <img
                    src="/branding/billify-logo.png"
                    alt="Billify"
                    className="h-11 w-11 scale-[1.35] object-contain"
                    onError={(event) => {
                      event.currentTarget.style.display = 'none'
                      event.currentTarget.nextElementSibling.style.display = 'block'
                    }}
                  />
                  <span className="billify-display hidden text-xl font-bold text-white">B</span>
                </div>
                <div className="min-w-0">
                  <p className="billify-display truncate text-[2rem] font-bold text-white">Billify</p>
                </div>
              </Link>
              <button
                onClick={() => setSidebarOpen(false)}
                className="rounded-2xl border border-white/15 bg-white/10 p-2 text-white/80 transition hover:border-primary-500/45 hover:text-white lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 rounded-[20px] border border-white/10 bg-white/5 px-4 py-4">
              <p className="text-[11px] font-black uppercase tracking-[0.22em] text-primary-200/68">
                Empresa activa global
              </p>
              <p className="mt-2.5 truncate text-[15px] font-bold text-white">{workspaceTitle}</p>
              <p className="mt-1 text-[11px] uppercase tracking-[0.18em] text-primary-200/75">
                {hasCompanies ? workspaceRoleLabel : 'Pendiente de configuracion'}
              </p>
              {hasCompanies ? (
                <>
                  <div className="relative mt-3.5">
                    <select
                      value={activeCompanyId || ''}
                      onChange={(event) => setActiveCompanyId(event.target.value)}
                      className="w-full appearance-none rounded-2xl border border-white/12 bg-[#2a2a2a] px-4 py-2.5 pr-10 text-sm font-semibold text-white outline-none transition focus:border-primary-500"
                    >
                      {companies.map((company) => (
                        <option key={company.id} value={company.id}>
                          {company.legal_name}
                        </option>
                      ))}
                    </select>
                    <ChevronRight className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 rotate-90 text-primary-200/70" />
                  </div>
                  <p className="mt-3 text-[13px] leading-5 text-primary-100/72">
                    Todos los módulos usan esta empresa. Cámbiala aquí una sola vez y el resto del panel se actualiza.
                  </p>
                </>
              ) : (
                <button
                  onClick={() => navigate('/app/empresas')}
                  className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-4 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
                >
                  <Building2 className="h-4 w-4" />
                  <span>Crear empresa</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4">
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
                        `group flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-[15px] font-semibold transition ${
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
            <div className="rounded-[22px] border border-white/12 bg-[#2a2a2a] p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.03)]">
              <div className="mb-3.5 flex items-center gap-3">
                {user?.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={displayName}
                    className="h-11 w-11 rounded-2xl border border-primary-500/25 object-cover"
                  />
                ) : (
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-500 font-black text-dark-DEFAULT">
                    {(displayName || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-bold text-white">{displayName}</p>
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
                  <span>{isSigningOut ? 'Cerrando sesion...' : 'Cerrar sesion'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className={`transition-all duration-300 ${sidebarOpen ? 'lg:pl-[264px]' : 'lg:pl-0'}`}>
        <header className="sticky top-0 z-30 border-b border-primary-500/10 bg-white/75 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1720px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-7">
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
                <h1 className="billify-display mt-1 text-[2rem] font-bold text-dark-DEFAULT sm:text-[2.4rem]">
                  {currentMeta.title}
                </h1>
                <p className="mt-1 max-w-3xl text-[15px] leading-6 text-dark-light">
                  {currentMeta.description}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-3 lg:flex">
              {hasCompanies ? (
                <div className="rounded-2xl border border-primary-500/15 bg-white px-4 py-3 text-left shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">Empresa activa global</p>
                  <div className="relative mt-2 min-w-[280px]">
                    <select
                      value={activeCompanyId || ''}
                      onChange={(event) => setActiveCompanyId(event.target.value)}
                      className="billify-select pr-12 text-sm font-semibold"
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
                <div className="rounded-2xl border border-primary-500/15 bg-white px-4 py-3 text-left shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">Rol activo</p>
                  <p className="mt-1 text-sm font-semibold text-dark-DEFAULT">{workspaceRoleLabel}</p>
                </div>
              ) : null}
              <div className="rounded-2xl border border-primary-500/15 bg-white px-4 py-3 text-right shadow-[0_12px_26px_-22px_rgba(32,32,32,0.4)]">
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">Hoy</p>
                <p className="mt-1 text-sm font-semibold text-dark-DEFAULT">
                  {new Date().toLocaleDateString('es-DO', {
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
                className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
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
                <p className="text-[11px] font-black uppercase tracking-[0.2em] text-primary-700">Empresa activa global</p>
                <div className="relative mt-3">
                  <select
                    value={activeCompanyId || ''}
                    onChange={(event) => setActiveCompanyId(event.target.value)}
                    className="billify-select pr-12 text-sm font-semibold"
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
                  Esta selección aplica para dashboard, facturas, clientes, productos, pagos, reportes y configuración.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-primary-500/15 bg-primary-50/80 p-4">
                <p className="text-sm font-semibold text-dark-DEFAULT">Todavía no tienes empresa activa.</p>
                <button
                  onClick={() => navigate('/app/empresas')}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT"
                >
                  <Building2 className="h-4 w-4" />
                  <span>Crear empresa</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <main className="px-4 py-5 sm:px-6 lg:px-7">
          <div className="mx-auto max-w-[1720px]">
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
