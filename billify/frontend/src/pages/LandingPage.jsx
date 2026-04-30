import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Lock,
  Mail,
  Package,
  ReceiptText,
  Settings,
  Shield,
  TrendingUp,
  Users,
  Wallet,
  Zap,
} from 'lucide-react'

/* ─────────────────────────────────────────────
   DATA (lógica intacta)
───────────────────────────────────────────── */
const navigationItems = [
  { label: 'Operación', href: '#operacion' },
  { label: 'Control', href: '#control' },
  { label: 'Cierre', href: '#cierre' },
]

const heroMetrics = [
  {
    label: 'Facturado hoy',
    value: 'RD$ 284,320',
    helper: 'Cobros e ingresos visibles desde el primer vistazo.',
    icon: CircleDollarSign,
    tone: 'primary',
  },
  {
    label: 'Cobrado',
    value: 'RD$ 173,980',
    helper: 'Pagos aplicados con balance actualizado.',
    icon: Wallet,
    tone: 'success',
  },
  {
    label: 'Pendiente',
    value: 'RD$ 110,340',
    helper: 'CxC lista para seguimiento y recordatorios.',
    icon: CreditCard,
    tone: 'warning',
  },
  {
    label: 'Workspace activo',
    value: '3 empresas',
    helper: 'Multiempresa, sucursales y permisos por contexto.',
    icon: Building2,
    tone: 'dark',
  },
]

const primaryHighlights = [
  'Permisos por empresa configurables',
  'Multi-moneda con equivalencias',
  'PDF, correo y verificacion publica',
  'Inventario, CxC y notas de ajuste',
]

const operationCards = [
  {
    title: 'Facturas listas para emitir',
    description: 'Sucursal, cliente, items, ITBIS, retencion, terminos y PDF dentro del mismo flujo.',
    icon: FileText,
  },
  {
    title: 'Cobros y conciliacion',
    description: 'Pagos parciales, balance pendiente, recordatorios y recibos sin salir del sistema.',
    icon: ReceiptText,
  },
  {
    title: 'Reportes que si sirven',
    description: 'Ventas, ingresos, clientes, productos e ITBIS con exportaciones reales y snapshots.',
    icon: FileSpreadsheet,
  },
  {
    title: 'Configuracion operativa',
    description: 'Monedas, tipos de cambio, permisos, correo, branding y respaldo desde la empresa activa.',
    icon: Settings,
  },
]

const setupSteps = [
  { title: 'Activa tu empresa', description: 'Define el contexto legal, visual y operativo desde el primer acceso.' },
  { title: 'Carga catalogos por sucursal', description: 'Clientes, productos y servicios quedan separados por la sede correcta.' },
  { title: 'Emite y cobra', description: 'La misma experiencia de facturas, pagos y alertas ya se refleja en la portada.' },
  { title: 'Controla con reportes', description: 'Ventas, ITBIS, balances y desempeno quedan listos para descargar.' },
]

const controlHighlights = [
  { title: 'Roles y permisos reales', description: 'Owner y admin pueden ajustar acceso por modulo y por accion para cada empresa.', icon: Lock },
  { title: 'Correo, PDF y seguimiento', description: 'Plantillas por empresa, envio automatico, adjunto PDF y recibos de pago configurables.', icon: Mail },
  { title: 'Trazabilidad y verificacion', description: 'Cada factura puede auditarse, verificarse en publico y conectarse a cobro online si aplica.', icon: Shield },
]

const closingFeatures = [
  { label: 'Multiempresa con empresa activa global', icon: Building2 },
  { label: 'Clientes, productos y sucursales conectados', icon: Users },
  { label: 'Moneda base, monedas habilitadas y tipos de cambio', icon: CircleDollarSign },
  { label: 'Respaldo JSON del tenant activo', icon: FileCheck2 },
]

const previewSidebarItems = [
  { label: 'Dashboard', icon: BarChart3, active: true },
  { label: 'Facturas', icon: FileText },
  { label: 'Pagos', icon: CreditCard },
  { label: 'Clientes', icon: Users },
  { label: 'Productos', icon: Package },
]

const previewReceivables = [
  { invoice: 'BIL-000482', customer: 'Hospital Norte', amount: 'US$ 2,450', status: 'Pendiente' },
  { invoice: 'BIL-000483', customer: 'Ferreteria A1', amount: 'RD$ 84,000', status: 'Parcial' },
  { invoice: 'BIL-000484', customer: 'Distribuidora Sol', amount: 'EUR 890', status: 'Emitida' },
]

const previewAlerts = [
  '2 facturas vencen hoy',
  '1 cliente con retencion activa',
  '3 productos con stock bajo',
]

const previewBars = [36, 54, 46, 70, 64, 88]
const previewBarLabels = ['L', 'M', 'M', 'J', 'V', 'S']

/* ─────────────────────────────────────────────
   DESIGN TOKENS — dorado > blanco > negro
───────────────────────────────────────────── */
const C = {
  gold:        '#FFD100',
  goldLight:   '#FFEE32',
  goldDim:     '#E6BC00',
  goldBg:      '#FFFBE6',
  goldBorder:  'rgba(255,209,0,0.28)',
  goldShadow:  'rgba(255,209,0,0.24)',

  white:       '#FFFFFF',
  offWhite:    '#FAFAF7',
  surface:     '#F4F3EF',
  border:      '#E8E6DF',

  ink:         '#202020',
  inkMid:      '#333533',
  inkLight:    '#5C5B57',
  inkFaint:    '#9B9A95',

  statusAmber: '#F59E0B',
}

/* ─────────────────────────────────────────────
   REUSABLE ATOMS
───────────────────────────────────────────── */
function GoldBtn({ to, children, large }) {
  return (
    <Link
      to={to}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: large ? 10 : 8,
        background: C.gold, color: C.ink,
        fontWeight: 800, fontSize: large ? 15 : 13,
        padding: large ? '14px 30px' : '10px 20px',
        borderRadius: large ? 16 : 12,
        textDecoration: 'none', letterSpacing: '-0.01em',
        boxShadow: `0 4px 20px ${C.goldShadow}`,
        transition: 'transform 0.15s, box-shadow 0.15s',
      }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 10px 34px rgba(255,209,0,0.38)` }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = `0 4px 20px ${C.goldShadow}` }}
    >
      {children}
    </Link>
  )
}

function OutlineBtn({ to, children, large, dark }) {
  return (
    <Link
      to={to}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 8,
        background: 'transparent',
        color: dark ? '#fff' : C.ink,
        fontWeight: 700, fontSize: large ? 15 : 13,
        padding: large ? '14px 30px' : '10px 20px',
        borderRadius: large ? 16 : 12,
        textDecoration: 'none',
        border: `1.5px solid ${dark ? 'rgba(255,255,255,0.2)' : C.border}`,
        transition: 'border-color 0.15s, background 0.15s',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = C.goldDim
        e.currentTarget.style.background = dark ? 'rgba(255,209,0,0.08)' : C.goldBg
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = dark ? 'rgba(255,255,255,0.2)' : C.border
        e.currentTarget.style.background = 'transparent'
      }}
    >
      {children}
    </Link>
  )
}

function SectionLabel({ children }) {
  return (
    <p style={{
      fontSize: 10, fontWeight: 900,
      textTransform: 'uppercase', letterSpacing: '0.18em',
      color: C.goldDim, marginBottom: 14,
    }}>
      {children}
    </p>
  )
}

/* ─────────────────────────────────────────────
   APP PREVIEW MOCK
───────────────────────────────────────────── */
function AppPreview() {
  return (
    <div style={{
      borderRadius: 22, overflow: 'hidden',
      border: `1.5px solid ${C.border}`,
      boxShadow: `0 32px 80px -16px rgba(32,32,32,0.13), 0 0 0 1px ${C.border}`,
      background: C.surface, fontFamily: 'inherit',
    }}>
      {/* Fake browser chrome */}
      <div style={{ background: C.ink, padding: '9px 14px', display: 'flex', alignItems: 'center', gap: 6 }}>
        {['#FF5F57', '#FFBD2E', '#28C940'].map(c => (
          <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c }} />
        ))}
        <div style={{
          flex: 1, margin: '0 10px', height: 20,
          background: 'rgba(255,255,255,0.07)', borderRadius: 6,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <span style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.03em' }}>
            app.billify.do/dashboard
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', height: 360 }}>
        {/* Sidebar */}
        <div style={{
          width: 168, background: C.ink, padding: '14px 10px',
          display: 'flex', flexDirection: 'column', gap: 3,
          flexShrink: 0,
          backgroundImage: `radial-gradient(ellipse at top left, rgba(255,209,0,0.09) 0%, transparent 55%)`,
        }}>
          <div style={{ padding: '6px 10px', marginBottom: 10, borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
            <img
              src="/branding/billify-logow.png" alt="Billify"
              style={{ height: 32, width: 'auto', objectFit: 'contain' }}
              onError={e => {
                e.currentTarget.style.display = 'none'
                e.currentTarget.nextElementSibling.style.display = 'flex'
              }}
            />
            <div style={{ display: 'none', alignItems: 'center', gap: 7 }}>
              <div style={{ width: 26, height: 26, background: C.gold, borderRadius: 7, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 14, fontWeight: 900, color: C.ink }}>B</span>
              </div>
              <span style={{ fontSize: 14, fontWeight: 900, color: '#fff', letterSpacing: '-0.02em' }}>Billify</span>
            </div>
          </div>

          <div style={{ padding: '7px 10px', background: 'rgba(255,255,255,0.04)', borderRadius: 10, marginBottom: 8 }}>
            <p style={{ fontSize: 7.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.16em', color: 'rgba(255,209,0,0.65)', marginBottom: 2 }}>Empresa activa</p>
            <p style={{ fontSize: 11, fontWeight: 700, color: '#fff' }}>Grupo Soluciones</p>
            <p style={{ fontSize: 8.5, color: 'rgba(255,255,255,0.4)', marginTop: 1 }}>Owner</p>
          </div>

          {previewSidebarItems.map(item => (
            <div key={item.label} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '8px 10px', borderRadius: 10,
              background: item.active ? C.gold : 'transparent',
              color: item.active ? C.ink : 'rgba(255,255,255,0.6)',
              fontSize: 11, fontWeight: item.active ? 800 : 500,
            }}>
              <item.icon style={{ width: 12, height: 12, flexShrink: 0 }} />
              {item.label}
            </div>
          ))}
        </div>

        {/* Main area */}
        <div style={{ flex: 1, padding: 14, overflowY: 'auto', background: C.surface, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
            {heroMetrics.slice(0, 3).map(m => (
              <div key={m.label} style={{
                background: C.white, borderRadius: 12, padding: '10px 12px',
                border: `1px solid ${C.border}`,
              }}>
                <p style={{ fontSize: 7.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.13em', color: C.inkFaint, marginBottom: 4 }}>{m.label}</p>
                <p style={{ fontSize: 13, fontWeight: 900, color: C.ink, letterSpacing: '-0.02em' }}>{m.value}</p>
              </div>
            ))}
          </div>

          {/* Chart row */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 148px', gap: 8 }}>
            <div style={{ background: C.white, borderRadius: 12, padding: 12, border: `1px solid ${C.border}` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
                <div>
                  <p style={{ fontSize: 7.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.13em', color: C.goldDim, marginBottom: 2 }}>Flujo semanal</p>
                  <p style={{ fontSize: 10.5, fontWeight: 700, color: C.ink }}>Ingresos vs Cobros</p>
                </div>
                <BarChart3 style={{ width: 14, height: 14, color: C.gold }} />
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', height: 64, gap: 5 }}>
                {previewBars.map((h, i) => (
                  <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, height: '100%', justifyContent: 'flex-end' }}>
                    <div style={{
                      width: '100%', height: `${h}%`,
                      background: i === previewBars.length - 1 ? C.gold : 'rgba(255,209,0,0.2)',
                      borderRadius: '4px 4px 0 0',
                    }} />
                    <span style={{ fontSize: 7.5, color: C.inkFaint, fontWeight: 600 }}>{previewBarLabels[i]}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Invoice card */}
            <div style={{
              background: C.ink, borderRadius: 12, padding: 12,
              backgroundImage: `radial-gradient(ellipse at top right, rgba(255,209,0,0.14) 0%, transparent 60%)`,
            }}>
              <p style={{ fontSize: 7.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.13em', color: C.gold, marginBottom: 6 }}>Factura lista</p>
              <p style={{ fontSize: 9, color: 'rgba(255,255,255,0.45)', marginBottom: 2 }}>BIL-000482</p>
              <p style={{ fontSize: 17, fontWeight: 900, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.1 }}>RD$<br />48,700</p>
              <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {[['ITBIS', 'RD$ 7,429'], ['Retención', 'RD$ 1,218']].map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 8.5, color: 'rgba(255,255,255,0.45)' }}>
                    <span>{k}</span><span>{v}</span>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: 4, display: 'flex', justifyContent: 'space-between', fontSize: 8.5, fontWeight: 700, color: '#fff' }}>
                  <span>Total</span><span>RD$ 47,482</span>
                </div>
              </div>
              <div style={{
                marginTop: 10, background: C.gold, borderRadius: 7,
                padding: '5px 0', textAlign: 'center',
                fontSize: 8.5, fontWeight: 900, color: C.ink, textTransform: 'uppercase', letterSpacing: '0.08em',
              }}>
                Descargar PDF
              </div>
            </div>
          </div>

          {/* CxC */}
          <div style={{ background: C.white, borderRadius: 12, padding: 12, border: `1px solid ${C.border}`, flex: 1 }}>
            <p style={{ fontSize: 7.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.13em', color: C.goldDim, marginBottom: 8 }}>Cuentas por cobrar</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {previewReceivables.map(r => (
                <div key={r.invoice} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '5px 8px', background: C.surface, borderRadius: 8 }}>
                  <div>
                    <p style={{ fontSize: 9.5, fontWeight: 700, color: C.ink }}>{r.invoice}</p>
                    <p style={{ fontSize: 8.5, color: C.inkFaint }}>{r.customer}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ fontSize: 9.5, fontWeight: 700, color: C.ink }}>{r.amount}</p>
                    <p style={{ fontSize: 8, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.1em', color: C.goldDim }}>{r.status}</p>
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

/* ─────────────────────────────────────────────
   LANDING PAGE
───────────────────────────────────────────── */
export default function LandingPage() {
  return (
    <div style={{ background: C.white, color: C.ink, minHeight: '100vh', fontFamily: "'Inter', system-ui, sans-serif" }}>

      {/* ═══ HEADER ════════════════════════════ */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: 'rgba(255,255,255,0.95)',
        backdropFilter: 'blur(18px)', WebkitBackdropFilter: 'blur(18px)',
        borderBottom: `1px solid ${C.border}`,
      }}>
        <div style={{
          maxWidth: 1200, margin: '0 auto', padding: '0 28px',
          height: 68, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
            <img
              src="/branding/billify-logo.png" alt="Billify"
              style={{ height: 46, width: 'auto', objectFit: 'contain' }}
              onError={e => {
                e.currentTarget.style.display = 'none'
                e.currentTarget.nextElementSibling.style.display = 'flex'
              }}
            />
            <div style={{ display: 'none', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 34, height: 34, background: C.gold, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: 18, fontWeight: 900, color: C.ink }}>B</span>
              </div>
              <span style={{ fontSize: 20, fontWeight: 900, color: C.ink, letterSpacing: '-0.03em' }}>Billify</span>
            </div>
          </Link>

          <nav style={{ display: 'flex', alignItems: 'center', gap: 34 }}>
            {navigationItems.map(n => (
              <a key={n.href} href={n.href} style={{
                fontSize: 13, fontWeight: 600, color: C.inkLight,
                textDecoration: 'none', letterSpacing: '-0.01em', transition: 'color 0.15s',
              }}
                onMouseEnter={e => e.currentTarget.style.color = C.ink}
                onMouseLeave={e => e.currentTarget.style.color = C.inkLight}
              >
                {n.label}
              </a>
            ))}
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <OutlineBtn to="/login">Entrar</OutlineBtn>
            <GoldBtn to="/register">
              Crear cuenta <ArrowRight style={{ width: 14, height: 14 }} />
            </GoldBtn>
          </div>
        </div>
      </header>

      {/* ═══ HERO ══════════════════════════════ */}
      <section style={{ background: C.white, padding: '88px 28px 80px', position: 'relative', overflow: 'hidden' }}>
        {/* Top accent bar */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: `linear-gradient(90deg, transparent 5%, ${C.gold} 30%, ${C.goldLight} 55%, ${C.gold} 80%, transparent 95%)` }} />

        {/* Decorative blob */}
        <div style={{ position: 'absolute', top: -60, right: -80, width: 560, height: 560, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,209,0,0.1) 0%, transparent 65%)`, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', bottom: -80, left: -60, width: 320, height: 320, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,209,0,0.06) 0%, transparent 65%)`, pointerEvents: 'none' }} />

        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1.08fr', gap: 64, alignItems: 'center', position: 'relative', zIndex: 1 }}>
          {/* Copy */}
          <div>
            <div style={{
              display: 'inline-flex', alignItems: 'center', gap: 7,
              background: C.gold, color: C.ink,
              fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.14em',
              padding: '6px 14px', borderRadius: 100, marginBottom: 26,
            }}>
              <Zap style={{ width: 10, height: 10 }} />
              Sistema de gestión de facturación
            </div>

            <h1 style={{
              fontSize: 'clamp(2.8rem, 4.5vw, 4.4rem)',
              fontWeight: 900, lineHeight: 0.94, letterSpacing: '-0.05em',
              color: C.ink, marginBottom: 22,
            }}>
              Factura.{' '}
              <span style={{
                background: `linear-gradient(135deg, ${C.gold} 20%, ${C.goldDim})`,
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
              }}>
                Cobra.
              </span>
              <br />Controla.
            </h1>

            <p style={{ fontSize: 16.5, lineHeight: 1.7, color: C.inkLight, maxWidth: 460, marginBottom: 32 }}>
              Billify conecta empresa activa, facturas, cobros, inventario y reportes en una sola
              experiencia — sin hojas de cálculo, sin caos, con la claridad que tu negocio merece.
            </p>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 40 }}>
              <GoldBtn to="/register" large>
                Empezar gratis <ArrowRight style={{ width: 16, height: 16 }} />
              </GoldBtn>
              <OutlineBtn to="/login" large>Ver workspace</OutlineBtn>
            </div>

            {/* Social proof numbers */}
            <div style={{ display: 'flex', gap: 0 }}>
              {[
                { val: '3+', sub: 'empresas por workspace' },
                { val: 'RD$ · US$ · €', sub: 'multi-moneda nativo' },
                { val: 'ITBIS', sub: 'fiscalidad dominicana' },
              ].map((s, i) => (
                <div key={s.val} style={{
                  padding: i === 0 ? '0 28px 0 0' : '0 28px',
                  borderLeft: i > 0 ? `1px solid ${C.border}` : 'none',
                }}>
                  <p style={{ fontSize: 17, fontWeight: 900, color: C.ink, letterSpacing: '-0.03em', lineHeight: 1.1 }}>{s.val}</p>
                  <p style={{ fontSize: 11, color: C.inkFaint, fontWeight: 500, marginTop: 3 }}>{s.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* App preview */}
          <AppPreview />
        </div>
      </section>

      {/* ═══ METRICS BAND (dark) ═══════════════ */}
      <section style={{ background: C.ink, padding: '0 28px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', borderLeft: '1px solid rgba(255,255,255,0.06)' }}>
          {heroMetrics.map(m => {
            const Icon = m.icon
            return (
              <div key={m.label} style={{
                padding: '38px 28px', borderRight: '1px solid rgba(255,255,255,0.06)',
                backgroundImage: `radial-gradient(ellipse at top left, rgba(255,209,0,0.05) 0%, transparent 60%)`,
              }}>
                <div style={{ width: 40, height: 40, borderRadius: 12, background: 'rgba(255,209,0,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                  <Icon style={{ width: 19, height: 19, color: C.gold }} />
                </div>
                <p style={{ fontSize: 9.5, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.16em', color: 'rgba(255,209,0,0.6)', marginBottom: 6 }}>{m.label}</p>
                <p style={{ fontSize: 21, fontWeight: 900, color: '#fff', letterSpacing: '-0.03em', lineHeight: 1.1, marginBottom: 6 }}>{m.value}</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.42)', lineHeight: 1.55 }}>{m.helper}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* ═══ OPERACION ═════════════════════════ */}
      <section id="operacion" style={{ background: C.surface, padding: '96px 28px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <div style={{ textAlign: 'center', marginBottom: 60 }}>
            <SectionLabel>Operación conectada</SectionLabel>
            <h2 style={{ fontSize: 'clamp(1.9rem, 3vw, 2.9rem)', fontWeight: 900, letterSpacing: '-0.04em', color: C.ink, lineHeight: 1.05 }}>
              Todo en el mismo flujo.<br />Sin saltar entre apps.
            </h2>
            <p style={{ marginTop: 14, fontSize: 15, color: C.inkLight, maxWidth: 520, margin: '14px auto 0' }}>
              Los módulos reales del producto — facturación, cobros, reportes y configuración — en una sola experiencia cohesiva.
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 14 }}>
            {operationCards.map(card => {
              const Icon = card.icon
              return (
                <article key={card.title} style={{
                  background: C.white, border: `1.5px solid ${C.border}`,
                  borderRadius: 20, padding: '26px 26px 24px',
                  transition: 'border-color 0.2s, box-shadow 0.2s', cursor: 'default',
                }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = C.gold; e.currentTarget.style.boxShadow = `0 8px 28px rgba(255,209,0,0.1)` }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.boxShadow = 'none' }}
                >
                  <div style={{ width: 48, height: 48, borderRadius: 14, background: C.gold, color: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18, boxShadow: `0 4px 14px ${C.goldShadow}` }}>
                    <Icon style={{ width: 22, height: 22 }} />
                  </div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 800, color: C.ink, letterSpacing: '-0.02em', marginBottom: 8 }}>{card.title}</h3>
                  <p style={{ fontSize: 13.5, lineHeight: 1.72, color: C.inkLight }}>{card.description}</p>
                </article>
              )
            })}
          </div>

          {/* Steps timeline */}
          <div style={{
            marginTop: 14, background: C.ink, borderRadius: 22,
            padding: '40px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)',
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${C.gold}, ${C.goldLight}, ${C.gold})` }} />
            {setupSteps.map((step, i) => (
              <div key={step.title} style={{
                paddingLeft: i === 0 ? 0 : 28,
                paddingRight: i === setupSteps.length - 1 ? 0 : 28,
                borderRight: i < setupSteps.length - 1 ? '1px solid rgba(255,255,255,0.07)' : 'none',
              }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: C.gold, color: C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, fontWeight: 900, marginBottom: 14, boxShadow: `0 4px 14px ${C.goldShadow}` }}>
                  {i + 1}
                </div>
                <p style={{ fontSize: 14, fontWeight: 800, color: '#fff', letterSpacing: '-0.01em', marginBottom: 6 }}>{step.title}</p>
                <p style={{ fontSize: 12.5, lineHeight: 1.65, color: 'rgba(255,255,255,0.48)' }}>{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══ HIGHLIGHTS STRIP ══════════════════ */}
      <section style={{ background: C.goldBg, borderTop: `1px solid rgba(255,209,0,0.25)`, borderBottom: `1px solid rgba(255,209,0,0.25)`, padding: '22px 28px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40, flexWrap: 'wrap' }}>
          {primaryHighlights.map(h => (
            <div key={h} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <CheckCircle2 style={{ width: 17, height: 17, color: C.goldDim, flexShrink: 0 }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: C.ink }}>{h}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ═══ CONTROL ═══════════════════════════ */}
      <section id="control" style={{ background: C.white, padding: '96px 28px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'start' }}>
          {/* Left */}
          <div>
            <SectionLabel>Control operativo</SectionLabel>
            <h2 style={{ fontSize: 'clamp(1.9rem, 2.8vw, 2.6rem)', fontWeight: 900, letterSpacing: '-0.04em', color: C.ink, lineHeight: 1.05, marginBottom: 18 }}>
              Lo que tu equipo<br />necesita para operar bien
            </h2>
            <p style={{ fontSize: 15, lineHeight: 1.72, color: C.inkLight, marginBottom: 32 }}>
              Roles, permisos, correo automatizado, PDF adjunto, trazabilidad completa y verificación pública — sin configuraciones extra.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {controlHighlights.map(item => {
                const Icon = item.icon
                return (
                  <div key={item.title} style={{
                    display: 'flex', gap: 16, alignItems: 'flex-start',
                    padding: '20px 22px', borderRadius: 16,
                    border: `1.5px solid ${C.border}`, background: C.offWhite,
                    transition: 'border-color 0.2s, background 0.2s', cursor: 'default',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = C.gold; e.currentTarget.style.background = C.goldBg }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.offWhite }}
                  >
                    <div style={{ width: 42, height: 42, flexShrink: 0, background: C.gold, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon style={{ width: 20, height: 20, color: C.ink }} />
                    </div>
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 800, color: C.ink, marginBottom: 4 }}>{item.title}</p>
                      <p style={{ fontSize: 13, lineHeight: 1.65, color: C.inkLight }}>{item.description}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Right */}
          <div>
            <SectionLabel>Características</SectionLabel>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              {closingFeatures.map(f => {
                const Icon = f.icon
                return (
                  <div key={f.label} style={{
                    padding: '22px 20px', borderRadius: 16,
                    border: `1.5px solid ${C.border}`, background: C.offWhite,
                    transition: 'border-color 0.2s, background 0.2s', cursor: 'default',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = C.gold; e.currentTarget.style.background = C.goldBg }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = C.border; e.currentTarget.style.background = C.offWhite }}
                  >
                    <div style={{ width: 40, height: 40, background: C.gold, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                      <Icon style={{ width: 18, height: 18, color: C.ink }} />
                    </div>
                    <p style={{ fontSize: 13, fontWeight: 700, color: C.ink, lineHeight: 1.45 }}>{f.label}</p>
                  </div>
                )
              })}
            </div>

            {/* Alerts banner (dark) */}
            <div style={{
              padding: '22px 24px', borderRadius: 18,
              background: C.ink, display: 'flex', gap: 16, alignItems: 'flex-start',
              backgroundImage: `radial-gradient(ellipse at top right, rgba(255,209,0,0.13) 0%, transparent 60%)`,
            }}>
              <div style={{ width: 42, height: 42, flexShrink: 0, background: C.gold, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BellRing style={{ width: 20, height: 20, color: C.ink }} />
              </div>
              <div>
                <p style={{ fontSize: 14, fontWeight: 800, color: '#fff', marginBottom: 4 }}>Alertas en tiempo real</p>
                <p style={{ fontSize: 12.5, lineHeight: 1.65, color: 'rgba(255,255,255,0.52)', marginBottom: 12 }}>
                  Facturas por vencer, retenciones activas, stock bajo — todo visible sin tener que buscar.
                </p>
                {previewAlerts.map(a => (
                  <div key={a} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'rgba(255,255,255,0.72)', marginBottom: 5 }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: C.gold, flexShrink: 0 }} />
                    {a}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ═══ CTA CIERRE (dark) ═════════════════ */}
      <section id="cierre" style={{ background: C.ink, padding: '100px 28px', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -100, left: '50%', transform: 'translateX(-50%)', width: 700, height: 400, borderRadius: '50%', background: `radial-gradient(circle, rgba(255,209,0,0.11) 0%, transparent 65%)`, pointerEvents: 'none' }} />

        <div style={{ maxWidth: 1200, margin: '0 auto', position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 80, alignItems: 'center' }}>
            {/* Left: CTA copy */}
            <div>
              {/* Big logo */}
              <div style={{ marginBottom: 28 }}>
                <img
                  src="/branding/billify-logow.png" alt="Billify"
                  style={{ height: 56, width: 'auto', objectFit: 'contain' }}
                  onError={e => {
                    e.currentTarget.style.display = 'none'
                    e.currentTarget.nextElementSibling.style.display = 'flex'
                  }}
                />
                <div style={{ display: 'none', alignItems: 'center', gap: 12 }}>
                  <div style={{ width: 46, height: 46, background: C.gold, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontSize: 24, fontWeight: 900, color: C.ink }}>B</span>
                  </div>
                  <span style={{ fontSize: 32, fontWeight: 900, color: '#fff', letterSpacing: '-0.04em' }}>Billify</span>
                </div>
              </div>

              <h2 style={{
                fontSize: 'clamp(2.2rem, 3.8vw, 3.6rem)',
                fontWeight: 900, letterSpacing: '-0.05em', lineHeight: 0.96,
                color: '#fff', marginBottom: 20,
              }}>
                Empieza hoy.<br />
                <span style={{ color: C.gold }}>Sin fricción.</span>
              </h2>
              <p style={{ fontSize: 16, color: 'rgba(255,255,255,0.52)', lineHeight: 1.72, marginBottom: 36, maxWidth: 440 }}>
                El mismo workspace que ves en la landing es el que usas adentro. Sin promesas de marketing — todo lo que promete la portada ya funciona.
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <GoldBtn to="/register" large>
                  Crear cuenta gratis <ArrowRight style={{ width: 16, height: 16 }} />
                </GoldBtn>
                <OutlineBtn to="/login" large dark>
                  Entrar al sistema
                </OutlineBtn>
              </div>
            </div>

            {/* Right: feature list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[
                { icon: Lock, label: 'Permisos configurables', sub: 'Por módulo y por acción, empresa activa.' },
                { icon: Mail, label: 'Correo y PDF operativos', sub: 'Plantillas por empresa, envío automático.' },
                { icon: Shield, label: 'Verificación pública', sub: 'Cada factura auditada y verificable.' },
                { icon: TrendingUp, label: 'Reportes reales', sub: 'Ventas, ITBIS, balances — listos para exportar.' },
              ].map(f => {
                const Icon = f.icon
                return (
                  <div key={f.label} style={{
                    display: 'flex', gap: 16, alignItems: 'center',
                    padding: '18px 20px', borderRadius: 16,
                    border: '1px solid rgba(255,255,255,0.08)',
                    background: 'rgba(255,255,255,0.04)',
                    transition: 'border-color 0.15s, background 0.15s', cursor: 'default',
                  }}
                    onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,209,0,0.4)'; e.currentTarget.style.background = 'rgba(255,209,0,0.05)' }}
                    onMouseLeave={e => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                  >
                    <div style={{ width: 40, height: 40, flexShrink: 0, background: C.gold, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon style={{ width: 18, height: 18, color: C.ink }} />
                    </div>
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 700, color: '#fff', marginBottom: 2 }}>{f.label}</p>
                      <p style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.46)' }}>{f.sub}</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ═══ FOOTER ════════════════════════════ */}
      <footer style={{ background: '#111', borderTop: '1px solid rgba(255,255,255,0.05)', padding: '24px 28px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 14 }}>
          <img
            src="/branding/billify-logow.png" alt="Billify"
            style={{ height: 30, width: 'auto', objectFit: 'contain', opacity: 0.55 }}
            onError={e => {
              e.currentTarget.style.display = 'none'
              e.currentTarget.nextElementSibling.style.display = 'block'
            }}
          />
          <span style={{ display: 'none', fontSize: 15, fontWeight: 900, color: 'rgba(255,255,255,0.4)', letterSpacing: '-0.02em' }}>Billify</span>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.28)' }}>
            © {new Date().getFullYear()} Billify — Sistema de gestión de facturación
          </p>
        </div>
      </footer>

    </div>
  )
}