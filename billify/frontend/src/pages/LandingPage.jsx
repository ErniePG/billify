import { Link } from 'react-router-dom'
import {
  FileText,
  Shield,
  Zap,
  Users,
  BarChart3,
  CheckCircle,
  ArrowRight,
  Mail,
  Phone,
  MapPin,
  Star,
  Download,
  TrendingUp,
  Clock,
  Award
} from 'lucide-react'

export default function LandingPage() {
  const features = [
    {
      icon: FileText,
      title: 'Facturación Electrónica',
      description: 'Genera NCF válidos y cumple con todas las normativas de la DGII de República Dominicana.'
    },
    {
      icon: Shield,
      title: 'Seguro y Confiable',
      description: 'Tus datos están protegidos con encriptación de nivel bancario y respaldos automáticos.'
    },
    {
      icon: Zap,
      title: 'Rápido y Eficiente',
      description: 'Crea facturas en segundos y envíalas por email automáticamente a tus clientes.'
    },
    {
      icon: Users,
      title: 'Multi-Usuario',
      description: 'Gestiona múltiples empresas y usuarios con diferentes roles y permisos.'
    },
    {
      icon: BarChart3,
      title: 'Reportes Inteligentes',
      description: 'Genera reportes 606/607 y análisis detallados de tus ventas automáticamente.'
    },
    {
      icon: CheckCircle,
      title: 'Fácil de Usar',
      description: 'Interfaz intuitiva diseñada para que puedas empezar a facturar en minutos.'
    }
  ]

  const testimonials = [
    {
      name: 'María García',
      role: 'CEO, Distribuidora del Norte',
      content: 'Billify transformó completamente nuestra facturación. Ahora todo es más rápido y cumplimos con la DGII sin estrés.',
      rating: 5
    },
    {
      name: 'Carlos Rodríguez',
      role: 'Contador, Inversiones RD',
      content: 'Los reportes 606/607 se generan automáticamente. Me ahorra horas de trabajo cada mes.',
      rating: 5
    },
    {
      name: 'Ana Martínez',
      role: 'Propietaria, Comercial XYZ',
      content: 'Fácil de usar y el soporte es excelente. Lo recomiendo 100% para cualquier negocio.',
      rating: 5
    }
  ]

  const benefits = [
    { icon: Clock, title: 'Ahorra tiempo', description: 'Automatiza tu facturación' },
    { icon: Shield, title: 'Cumple con DGII', description: 'Siempre actualizado' },
    { icon: TrendingUp, title: 'Crece tu negocio', description: 'Datos e insights valiosos' },
    { icon: Award, title: 'Soporte local', description: 'Equipo en República Dominicana' },
  ]

  return (
    <div className="min-h-screen bg-white overflow-x-hidden">

      {/* ═══════════════ NAVBAR ═══════════════ */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-[#202020]/90 backdrop-blur-xl border-b border-[#FFD100]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-[72px]">

            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 group">
              <div className="relative">
                <div className="w-10 h-10 bg-gradient-to-br from-[#FFD100] to-[#FFEE32] rounded-xl flex items-center justify-center shadow-lg shadow-[#FFD100]/20 group-hover:shadow-[#FFD100]/40 transition-shadow duration-300">
                  <span className="text-[#202020] font-black text-xl">B</span>
                </div>
              </div>
              <span className="text-xl font-black text-white tracking-tight">
                Billi<span className="text-[#FFD100]">fy</span>
              </span>
            </Link>

            {/* Desktop menu */}
            <div className="hidden md:flex items-center gap-2">
              <a href="#features" className="text-[#D6D6D6]/70 hover:text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-white/5 transition-all duration-200">
                Características
              </a>
              <a href="#benefits" className="text-[#D6D6D6]/70 hover:text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-white/5 transition-all duration-200">
                Beneficios
              </a>
              <a href="#testimonials" className="text-[#D6D6D6]/70 hover:text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-white/5 transition-all duration-200">
                Testimonios
              </a>

              <div className="w-px h-6 bg-white/10 mx-3" />

              <Link
                to="/login"
                className="text-white text-sm font-bold px-5 py-2.5 rounded-xl hover:bg-white/5 border border-white/10 hover:border-white/20 transition-all duration-200"
              >
                Iniciar Sesión
              </Link>
              <Link
                to="/register"
                className="bg-gradient-to-r from-[#FFD100] to-[#FFEE32] text-[#202020] text-sm font-bold px-6 py-2.5 rounded-xl shadow-lg shadow-[#FFD100]/20 hover:shadow-[#FFD100]/40 hover:scale-[1.02] active:scale-[0.98] transition-all duration-200"
              >
                Comenzar Gratis
              </Link>
            </div>

            {/* Mobile CTA */}
            <div className="md:hidden flex items-center gap-2">
              <Link
                to="/login"
                className="text-white text-sm font-bold px-4 py-2 rounded-lg"
              >
                Entrar
              </Link>
              <Link
                to="/register"
                className="bg-gradient-to-r from-[#FFD100] to-[#FFEE32] text-[#202020] text-sm font-bold px-5 py-2 rounded-xl shadow-lg shadow-[#FFD100]/20"
              >
                Registrarse
              </Link>
            </div>
          </div>
        </div>
        {/* Gold accent line at bottom of nav */}
        <div className="h-px bg-gradient-to-r from-transparent via-[#FFD100]/30 to-transparent" />
      </nav>

      {/* ═══════════════ HERO SECTION ═══════════════ */}
      <section className="relative pt-[72px] overflow-hidden">
        {/* Background: subtle warm gradient */}
        <div className="absolute inset-0 bg-[#FAFAF8]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(255,209,0,0.08),transparent)]" />
        <div className="absolute inset-0 bg-[radial-gradient(#D6D6D6_1px,transparent_1px)] [background-size:32px_32px] opacity-[0.08]" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20 lg:pt-28 pb-20 lg:pb-32">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">

            {/* ── Left: Text ── */}
            <div className="max-w-xl">
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#FFD100]/10 rounded-full border border-[#FFD100]/20 mb-8">
                <div className="w-1.5 h-1.5 bg-[#FFD100] rounded-full animate-pulse" />
                <span className="text-[#333533] font-bold text-xs tracking-wide uppercase">Sistema #1 de Facturación en RD</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] xl:text-6xl font-black text-[#202020] leading-[1.08] tracking-tight mb-6">
                Facturación{' '}
                <span className="relative inline-block">
                  <span className="relative z-10">Simple</span>
                  <span className="absolute bottom-1 left-0 right-0 h-3 bg-[#FFD100]/30 -z-0 rounded-sm" />
                </span>
                {' '}y{' '}
                <span className="text-[#FFD100]">Poderosa</span>
              </h1>

              <p className="text-lg text-[#333533]/70 leading-relaxed mb-10 max-w-md">
                Cumple con la DGII, ahorra tiempo y haz crecer tu negocio con el sistema de facturación más moderno de República Dominicana.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 mb-10">
                <Link
                  to="/register"
                  className="group bg-gradient-to-r from-[#FFD100] to-[#FFEE32] text-[#202020] font-bold px-8 py-4 rounded-2xl flex items-center justify-center gap-3 shadow-xl shadow-[#FFD100]/20 hover:shadow-2xl hover:shadow-[#FFD100]/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 text-base"
                >
                  <span>Empezar Ahora</span>
                  <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-200" />
                </Link>
                <a
                  href="#features"
                  className="bg-[#202020] text-white font-bold px-8 py-4 rounded-2xl flex items-center justify-center hover:bg-[#333533] transition-all duration-300 text-base shadow-xl shadow-[#202020]/10"
                >
                  Ver Características
                </a>
              </div>

              {/* Trust signals */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-[#FFD100]" />
                  <span className="text-[#333533]/60 font-semibold text-sm">Sin tarjeta de crédito</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4 text-[#FFD100]" />
                  <span className="text-[#333533]/60 font-semibold text-sm">Prueba gratuita 14 días</span>
                </div>
              </div>
            </div>

            {/* ── Right: Dashboard SVG Illustration ── */}
            <div className="relative lg:pl-4">
              {/* Ambient glow */}
              <div className="absolute -top-20 -right-20 w-80 h-80 bg-[#FFD100]/10 rounded-full blur-[80px] pointer-events-none" />
              <div className="absolute -bottom-16 -left-16 w-60 h-60 bg-[#FFEE32]/8 rounded-full blur-[60px] pointer-events-none" />

              <div className="relative">
                <svg viewBox="0 0 560 440" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-2xl">
                  {/* Dashboard background */}
                  <rect x="20" y="16" width="520" height="408" rx="20" fill="#202020" />
                  <rect x="20" y="16" width="520" height="408" rx="20" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.15" />

                  {/* Top bar */}
                  <rect x="20" y="16" width="520" height="52" rx="20" fill="#282828" />
                  <rect x="20" y="48" width="520" height="20" fill="#282828" />

                  {/* Window controls */}
                  <circle cx="48" cy="42" r="5" fill="#FF5F57" />
                  <circle cx="66" cy="42" r="5" fill="#FEBC2E" />
                  <circle cx="84" cy="42" r="5" fill="#28C840" />

                  {/* Title bar text */}
                  <rect x="220" y="36" width="120" height="12" rx="6" fill="#D6D6D6" opacity="0.12" />

                  {/* Sidebar */}
                  <rect x="20" y="68" width="140" height="356" fill="#1A1A1A" />
                  <rect x="20" y="404" width="140" height="20" rx="20" fill="#1A1A1A" />

                  {/* Sidebar - logo area */}
                  <rect x="40" y="84" width="32" height="32" rx="8" fill="#FFD100" fillOpacity="0.12" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.2" />
                  <text x="56" y="106" textAnchor="middle" fill="#FFD100" fontSize="14" fontWeight="bold" fontFamily="system-ui">B</text>
                  <rect x="82" y="92" width="60" height="8" rx="4" fill="#D6D6D6" opacity="0.15" />
                  <rect x="82" y="104" width="40" height="6" rx="3" fill="#D6D6D6" opacity="0.08" />

                  {/* Sidebar nav items */}
                  <rect x="32" y="136" width="116" height="32" rx="8" fill="#FFD100" fillOpacity="0.08" />
                  <rect x="48" y="148" width="12" height="8" rx="2" fill="#FFD100" fillOpacity="0.5" />
                  <rect x="68" y="148" width="60" height="8" rx="4" fill="#FFD100" fillOpacity="0.4" />

                  <rect x="48" y="184" width="12" height="8" rx="2" fill="#D6D6D6" opacity="0.12" />
                  <rect x="68" y="184" width="50" height="8" rx="4" fill="#D6D6D6" opacity="0.1" />

                  <rect x="48" y="212" width="12" height="8" rx="2" fill="#D6D6D6" opacity="0.12" />
                  <rect x="68" y="212" width="55" height="8" rx="4" fill="#D6D6D6" opacity="0.1" />

                  <rect x="48" y="240" width="12" height="8" rx="2" fill="#D6D6D6" opacity="0.12" />
                  <rect x="68" y="240" width="45" height="8" rx="4" fill="#D6D6D6" opacity="0.1" />

                  <rect x="48" y="268" width="12" height="8" rx="2" fill="#D6D6D6" opacity="0.12" />
                  <rect x="68" y="268" width="58" height="8" rx="4" fill="#D6D6D6" opacity="0.1" />

                  {/* ── Main content area ── */}

                  {/* Stat cards row */}
                  {/* Card 1: Revenue */}
                  <rect x="176" y="82" width="110" height="72" rx="10" fill="#2A2A2A" stroke="#333533" strokeWidth="0.5" />
                  <text x="192" y="102" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.4">Ingresos</text>
                  <text x="192" y="120" fill="#FFEE32" fontSize="14" fontWeight="bold" fontFamily="system-ui">$2.4M</text>
                  <rect x="192" y="130" width="40" height="12" rx="6" fill="#28C840" fillOpacity="0.12" />
                  <text x="200" y="139" fill="#28C840" fontSize="7" fontWeight="bold" fontFamily="system-ui">+18.2%</text>

                  {/* Card 2: Facturas */}
                  <rect x="296" y="82" width="110" height="72" rx="10" fill="#2A2A2A" stroke="#333533" strokeWidth="0.5" />
                  <text x="312" y="102" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.4">Facturas</text>
                  <text x="312" y="120" fill="white" fontSize="14" fontWeight="bold" fontFamily="system-ui">1,847</text>
                  <rect x="312" y="130" width="36" height="12" rx="6" fill="#28C840" fillOpacity="0.12" />
                  <text x="319" y="139" fill="#28C840" fontSize="7" fontWeight="bold" fontFamily="system-ui">+9.4%</text>

                  {/* Card 3: Clientes */}
                  <rect x="416" y="82" width="110" height="72" rx="10" fill="#2A2A2A" stroke="#333533" strokeWidth="0.5" />
                  <text x="432" y="102" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.4">Clientes</text>
                  <text x="432" y="120" fill="white" fontSize="14" fontWeight="bold" fontFamily="system-ui">324</text>
                  <rect x="432" y="130" width="32" height="12" rx="6" fill="#FFD100" fillOpacity="0.12" />
                  <text x="438" y="139" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">+5.1%</text>

                  {/* ── Chart area ── */}
                  <rect x="176" y="168" width="230" height="140" rx="10" fill="#2A2A2A" stroke="#333533" strokeWidth="0.5" />
                  <text x="192" y="190" fill="#D6D6D6" fontSize="8" fontWeight="bold" fontFamily="system-ui" opacity="0.6">Ventas Mensuales</text>
                  <text x="192" y="202" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.3">Últimos 6 meses</text>

                  {/* Chart bars */}
                  <rect x="200" y="254" width="22" height="36" rx="4" fill="#FFD100" fillOpacity="0.2" />
                  <rect x="200" y="270" width="22" height="20" rx="4" fill="#FFD100" fillOpacity="0.6" />

                  <rect x="230" y="242" width="22" height="48" rx="4" fill="#FFD100" fillOpacity="0.2" />
                  <rect x="230" y="260" width="22" height="30" rx="4" fill="#FFD100" fillOpacity="0.6" />

                  <rect x="260" y="230" width="22" height="60" rx="4" fill="#FFD100" fillOpacity="0.2" />
                  <rect x="260" y="254" width="22" height="36" rx="4" fill="#FFD100" fillOpacity="0.6" />

                  <rect x="290" y="238" width="22" height="52" rx="4" fill="#FFD100" fillOpacity="0.2" />
                  <rect x="290" y="260" width="22" height="30" rx="4" fill="#FFD100" fillOpacity="0.6" />

                  <rect x="320" y="224" width="22" height="66" rx="4" fill="#FFD100" fillOpacity="0.2" />
                  <rect x="320" y="248" width="22" height="42" rx="4" fill="#FFD100" fillOpacity="0.6" />

                  <rect x="350" y="216" width="22" height="74" rx="4" fill="#FFD100" fillOpacity="0.25" />
                  <rect x="350" y="238" width="22" height="52" rx="4" fill="#FFD100" />

                  {/* Chart baseline */}
                  <line x1="196" y1="290" x2="386" y2="290" stroke="#D6D6D6" strokeWidth="0.5" strokeOpacity="0.1" />

                  {/* ── Recent invoices ── */}
                  <rect x="416" y="168" width="110" height="140" rx="10" fill="#2A2A2A" stroke="#333533" strokeWidth="0.5" />
                  <text x="432" y="190" fill="#D6D6D6" fontSize="8" fontWeight="bold" fontFamily="system-ui" opacity="0.6">Recientes</text>

                  {/* Invoice mini items */}
                  <rect x="428" y="200" width="86" height="28" rx="6" fill="#303030" />
                  <rect x="436" y="208" width="40" height="5" rx="2.5" fill="#D6D6D6" opacity="0.2" />
                  <rect x="436" y="216" width="28" height="4" rx="2" fill="#FFEE32" opacity="0.4" />
                  <rect x="496" y="208" width="10" height="12" rx="3" fill="#28C840" fillOpacity="0.15" />

                  <rect x="428" y="234" width="86" height="28" rx="6" fill="#303030" />
                  <rect x="436" y="242" width="36" height="5" rx="2.5" fill="#D6D6D6" opacity="0.2" />
                  <rect x="436" y="250" width="32" height="4" rx="2" fill="#FFEE32" opacity="0.4" />
                  <rect x="496" y="242" width="10" height="12" rx="3" fill="#28C840" fillOpacity="0.15" />

                  <rect x="428" y="268" width="86" height="28" rx="6" fill="#303030" />
                  <rect x="436" y="276" width="44" height="5" rx="2.5" fill="#D6D6D6" opacity="0.2" />
                  <rect x="436" y="284" width="30" height="4" rx="2" fill="#FFEE32" opacity="0.4" />
                  <rect x="496" y="276" width="10" height="12" rx="3" fill="#FFD100" fillOpacity="0.2" />

                  {/* ── Bottom: Invoice preview row ── */}
                  <rect x="176" y="320" width="350" height="90" rx="10" fill="#2A2A2A" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.1" />

                  {/* Invoice mini */}
                  <rect x="190" y="334" width="36" height="44" rx="4" fill="#FFD100" fillOpacity="0.06" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.15" />
                  <rect x="196" y="340" width="24" height="3" rx="1.5" fill="#FFD100" fillOpacity="0.3" />
                  <rect x="196" y="346" width="18" height="2" rx="1" fill="#D6D6D6" opacity="0.12" />
                  <rect x="196" y="351" width="20" height="2" rx="1" fill="#D6D6D6" opacity="0.08" />
                  <rect x="196" y="356" width="16" height="2" rx="1" fill="#D6D6D6" opacity="0.08" />
                  <rect x="196" y="364" width="24" height="6" rx="2" fill="#FFD100" fillOpacity="0.15" />
                  <text x="202" y="370" fill="#FFD100" fontSize="4" fontWeight="bold" fontFamily="system-ui">$3,245</text>

                  {/* Invoice details */}
                  <text x="240" y="348" fill="#D6D6D6" fontSize="9" fontWeight="bold" fontFamily="system-ui" opacity="0.8">Factura B01-00004827</text>
                  <text x="240" y="362" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.35">Distribuidora del Norte SRL • 04/03/2026</text>

                  {/* e-NCF badge */}
                  <rect x="240" y="370" width="40" height="14" rx="4" fill="#FFD100" fillOpacity="0.08" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.12" />
                  <text x="260" y="380" textAnchor="middle" fill="#FFD100" fontSize="6" fontWeight="bold" fontFamily="system-ui">e-NCF</text>

                  {/* RNC tag */}
                  <rect x="286" y="370" width="56" height="14" rx="4" fill="#D6D6D6" fillOpacity="0.05" />
                  <text x="314" y="380" textAnchor="middle" fill="#D6D6D6" fontSize="6" fontFamily="system-ui" opacity="0.3">RNC válido</text>

                  {/* Status + amount */}
                  <rect x="432" y="338" width="72" height="24" rx="6" fill="#28C840" fillOpacity="0.1" stroke="#28C840" strokeWidth="0.5" strokeOpacity="0.2" />
                  <text x="468" y="354" textAnchor="middle" fill="#28C840" fontSize="8" fontWeight="bold" fontFamily="system-ui">Pagada ✓</text>

                  <text x="432" y="378" fill="#FFEE32" fontSize="13" fontWeight="bold" fontFamily="system-ui">RD$ 3,245.00</text>
                  <text x="432" y="390" fill="#D6D6D6" fontSize="6" fontFamily="system-ui" opacity="0.25">ITBIS incluido</text>

                  {/* Floating decorations */}
                  <circle cx="8" cy="100" r="6" fill="#FFD100" fillOpacity="0.08" />
                  <circle cx="552" cy="60" r="8" fill="#FFD100" fillOpacity="0.06" />
                  <circle cx="556" cy="380" r="12" fill="#FFEE32" fillOpacity="0.04" />
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom curve */}
        <div className="absolute bottom-0 left-0 right-0">
          <svg viewBox="0 0 1440 60" fill="none" preserveAspectRatio="none" className="w-full h-[40px]">
            <path d="M0,60 L0,20 Q360,0 720,20 Q1080,40 1440,20 L1440,60 Z" fill="#202020" />
          </svg>
        </div>
      </section>

      {/* ═══════════════ BENEFITS BAR ═══════════════ */}
      <section id="benefits" className="relative bg-[#202020] py-16 sm:py-20 px-4">
        {/* Subtle gold gradient */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,209,0,0.03),transparent_70%)]" />

        <div className="relative max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-12">
            {benefits.map((benefit, idx) => (
              <div key={idx} className="text-center group">
                <div className="inline-flex w-14 h-14 bg-[#FFD100]/[0.07] border border-[#FFD100]/10 rounded-2xl items-center justify-center mb-4 group-hover:bg-[#FFD100]/[0.12] group-hover:border-[#FFD100]/20 transition-all duration-300">
                  <benefit.icon className="h-6 w-6 text-[#FFD100]" />
                </div>
                <h3 className="text-white font-bold text-base mb-1">{benefit.title}</h3>
                <p className="text-[#D6D6D6]/40 text-sm font-medium">{benefit.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ FEATURES SECTION ═══════════════ */}
      <section id="features" className="relative py-20 sm:py-28 px-4 bg-white">
        {/* Subtle pattern */}
        <div className="absolute inset-0 bg-[radial-gradient(#D6D6D6_1px,transparent_1px)] [background-size:28px_28px] opacity-[0.06]" />

        <div className="relative max-w-7xl mx-auto">
          {/* Section header */}
          <div className="text-center mb-16 sm:mb-20 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#FFD100]/10 rounded-full border border-[#FFD100]/15 mb-6">
              <Zap className="h-3.5 w-3.5 text-[#FFD100]" />
              <span className="text-[#333533] font-bold text-xs uppercase tracking-wider">Características</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#202020] tracking-tight mb-5 leading-tight">
              Todo lo que necesitas{' '}
              <span className="relative inline-block">
                <span className="relative z-10">para facturar</span>
                <span className="absolute bottom-1 left-0 right-0 h-3 bg-[#FFD100]/25 -z-0 rounded-sm" />
              </span>
            </h2>
            <p className="text-[#333533]/50 text-lg leading-relaxed">
              Potentes herramientas diseñadas para simplificar tu facturación y mantener el cumplimiento con la DGII
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {features.map((feature, idx) => (
              <div
                key={idx}
                className="group bg-white rounded-2xl p-8 border border-[#E8E8E8]/60 hover:border-[#FFD100]/30 hover:shadow-xl hover:shadow-[#FFD100]/[0.04] transition-all duration-500"
              >
                <div className="w-14 h-14 bg-[#202020] rounded-2xl flex items-center justify-center mb-6 group-hover:bg-gradient-to-br group-hover:from-[#FFD100] group-hover:to-[#FFEE32] transition-all duration-500 shadow-lg shadow-[#202020]/10 group-hover:shadow-[#FFD100]/20">
                  <feature.icon className="h-6 w-6 text-[#FFD100] group-hover:text-[#202020] transition-colors duration-500" />
                </div>
                <h3 className="text-xl font-bold text-[#202020] mb-3 tracking-tight">{feature.title}</h3>
                <p className="text-[#333533]/50 leading-relaxed text-[15px]">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ INVOICE SHOWCASE ═══════════════ */}
      <section className="relative py-20 sm:py-28 px-4 bg-[#FAFAF8] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(255,209,0,0.06),transparent_60%)]" />

        <div className="relative max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center">

            {/* Left: Invoice SVG */}
            <div className="relative order-2 lg:order-1">
              <div className="absolute -top-12 -left-12 w-64 h-64 bg-[#FFD100]/5 rounded-full blur-[60px]" />

              <svg viewBox="0 0 400 500" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full max-w-md mx-auto h-auto drop-shadow-xl">
                {/* Shadow layer */}
                <rect x="36" y="24" width="340" height="460" rx="16" fill="#D6D6D6" opacity="0.15" />
                {/* Main paper */}
                <rect x="30" y="18" width="340" height="460" rx="16" fill="white" stroke="#E8E8E8" strokeWidth="1" />

                {/* Gold accent stripe */}
                <rect x="30" y="18" width="340" height="70" rx="16" fill="#FFD100" fillOpacity="0.06" />
                <rect x="30" y="72" width="340" height="16" fill="white" />

                {/* Logo area */}
                <rect x="52" y="34" width="40" height="40" rx="10" fill="#FFD100" fillOpacity="0.12" stroke="#FFD100" strokeWidth="1" strokeOpacity="0.2" />
                <text x="72" y="60" textAnchor="middle" fill="#FFD100" fontSize="18" fontWeight="bold" fontFamily="system-ui">B</text>

                <text x="104" y="50" fill="#202020" fontSize="14" fontWeight="bold" fontFamily="system-ui">BILLIFY</text>
                <text x="104" y="66" fill="#333533" fontSize="7" fontFamily="system-ui" opacity="0.35">Facturación Electrónica</text>

                {/* FACTURA badge */}
                <rect x="280" y="36" width="72" height="28" rx="8" fill="#202020" />
                <text x="316" y="54" textAnchor="middle" fill="#FFD100" fontSize="9" fontWeight="bold" fontFamily="system-ui">FACTURA</text>

                {/* Invoice number & date */}
                <text x="52" y="108" fill="#333533" fontSize="7" fontFamily="system-ui" opacity="0.35">No. Factura</text>
                <text x="52" y="122" fill="#202020" fontSize="12" fontWeight="bold" fontFamily="system-ui">B01-00004827</text>

                <text x="200" y="108" fill="#333533" fontSize="7" fontFamily="system-ui" opacity="0.35">Fecha de emisión</text>
                <text x="200" y="122" fill="#202020" fontSize="10" fontFamily="system-ui">04 Marzo, 2026</text>

                {/* e-NCF + RNC row */}
                <rect x="52" y="136" width="56" height="20" rx="6" fill="#FFD100" fillOpacity="0.1" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.2" />
                <text x="80" y="149" textAnchor="middle" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">e-NCF</text>

                <text x="118" y="149" fill="#333533" fontSize="7" fontFamily="system-ui" opacity="0.35">RNC: 1-31-12345-6</text>

                {/* Divider */}
                <line x1="52" y1="168" x2="348" y2="168" stroke="#E8E8E8" strokeWidth="1" />

                {/* Client section */}
                <text x="52" y="188" fill="#FFD100" fontSize="8" fontWeight="bold" fontFamily="system-ui" letterSpacing="1">CLIENTE</text>
                <text x="52" y="204" fill="#202020" fontSize="10" fontWeight="bold" fontFamily="system-ui">Distribuidora del Norte SRL</text>
                <text x="52" y="218" fill="#333533" fontSize="8" fontFamily="system-ui" opacity="0.4">RNC: 1-01-98765-4 • Santo Domingo</text>

                {/* Table header */}
                <rect x="52" y="236" width="296" height="28" rx="6" fill="#202020" />
                <text x="66" y="254" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">DESCRIPCIÓN</text>
                <text x="216" y="254" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">CANT.</text>
                <text x="262" y="254" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">PRECIO</text>
                <text x="318" y="254" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">TOTAL</text>

                {/* Row 1 */}
                <text x="66" y="284" fill="#202020" fontSize="9" fontFamily="system-ui">Servicio de consultoría</text>
                <text x="228" y="284" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">3</text>
                <text x="262" y="284" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">$450.00</text>
                <text x="318" y="284" fill="#202020" fontSize="9" fontWeight="bold" fontFamily="system-ui">$1,350.00</text>
                <line x1="52" y1="294" x2="348" y2="294" stroke="#E8E8E8" strokeWidth="0.5" />

                {/* Row 2 */}
                <text x="66" y="314" fill="#202020" fontSize="9" fontFamily="system-ui">Licencia software anual</text>
                <text x="228" y="314" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">1</text>
                <text x="262" y="314" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">$800.00</text>
                <text x="318" y="314" fill="#202020" fontSize="9" fontWeight="bold" fontFamily="system-ui">$800.00</text>
                <line x1="52" y1="324" x2="348" y2="324" stroke="#E8E8E8" strokeWidth="0.5" />

                {/* Row 3 */}
                <text x="66" y="344" fill="#202020" fontSize="9" fontFamily="system-ui">Soporte técnico mensual</text>
                <text x="228" y="344" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">5</text>
                <text x="262" y="344" fill="#333533" fontSize="9" fontFamily="system-ui" opacity="0.6">$120.00</text>
                <text x="318" y="344" fill="#202020" fontSize="9" fontWeight="bold" fontFamily="system-ui">$600.00</text>

                {/* Totals */}
                <line x1="230" y1="360" x2="348" y2="360" stroke="#E8E8E8" strokeWidth="1" />

                <text x="240" y="380" fill="#333533" fontSize="8" fontFamily="system-ui" opacity="0.5">Subtotal</text>
                <text x="318" y="380" fill="#333533" fontSize="9" fontFamily="system-ui">$2,750.00</text>

                <text x="240" y="398" fill="#333533" fontSize="8" fontFamily="system-ui" opacity="0.5">ITBIS 18%</text>
                <text x="318" y="398" fill="#333533" fontSize="9" fontFamily="system-ui">$495.00</text>

                {/* Total box */}
                <rect x="230" y="408" width="118" height="32" rx="8" fill="#FFD100" fillOpacity="0.1" stroke="#FFD100" strokeWidth="1" strokeOpacity="0.25" />
                <text x="246" y="428" fill="#202020" fontSize="9" fontWeight="bold" fontFamily="system-ui">TOTAL</text>
                <text x="318" y="428" fill="#202020" fontSize="12" fontWeight="bold" fontFamily="system-ui">$3,245.00</text>

                {/* PAGADA stamp */}
                <rect x="52" y="414" width="64" height="26" rx="6" fill="#28C840" fillOpacity="0.08" stroke="#28C840" strokeWidth="1" strokeOpacity="0.2" />
                <text x="84" y="431" textAnchor="middle" fill="#28C840" fontSize="9" fontWeight="bold" fontFamily="system-ui">PAGADA ✓</text>

                {/* QR Code */}
                <rect x="52" y="450" width="22" height="22" rx="3" fill="#E8E8E8" fillOpacity="0.4" />
                <rect x="55" y="453" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="61" y="453" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="67" y="453" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="55" y="459" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="67" y="459" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="55" y="465" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="61" y="465" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />
                <rect x="67" y="465" width="4" height="4" rx="0.5" fill="#333533" opacity="0.15" />

                <text x="82" y="462" fill="#333533" fontSize="6" fontFamily="system-ui" opacity="0.25">Verificar en dgii.gov.do</text>
              </svg>
            </div>

            {/* Right: Text */}
            <div className="order-1 lg:order-2">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#FFD100]/10 rounded-full border border-[#FFD100]/15 mb-6">
                <FileText className="h-3.5 w-3.5 text-[#FFD100]" />
                <span className="text-[#333533] font-bold text-xs uppercase tracking-wider">Facturación</span>
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-[#202020] tracking-tight mb-6 leading-tight">
                Facturas profesionales con{' '}
                <span className="text-[#FFD100]">validez fiscal</span>
              </h2>

              <p className="text-[#333533]/50 text-lg leading-relaxed mb-8">
                Genera facturas electrónicas con NCF válidos, calcula el ITBIS automáticamente, y mantén el cumplimiento total con la DGII.
              </p>

              <div className="space-y-4 mb-10">
                {[
                  'NCF válidos generados automáticamente',
                  'Cálculo automático de ITBIS 18%',
                  'Reportes 606 y 607 en un click',
                  'Envío por email directo al cliente',
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-3">
                    <div className="w-6 h-6 bg-[#FFD100]/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <CheckCircle className="h-3.5 w-3.5 text-[#FFD100]" />
                    </div>
                    <span className="text-[#333533]/70 font-medium text-[15px]">{item}</span>
                  </div>
                ))}
              </div>

              <Link
                to="/register"
                className="group inline-flex items-center gap-2 bg-[#202020] text-white font-bold px-7 py-3.5 rounded-xl hover:bg-[#333533] transition-all duration-300 shadow-lg shadow-[#202020]/10"
              >
                <span>Crear mi primera factura</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════ TESTIMONIALS ═══════════════ */}
      <section id="testimonials" className="relative py-20 sm:py-28 px-4 bg-[#202020] overflow-hidden">
        {/* Background accent */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(255,209,0,0.04),transparent_50%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,209,0,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,209,0,0.02)_1px,transparent_1px)] [background-size:64px_64px]" />

        <div className="relative max-w-7xl mx-auto">
          {/* Section header */}
          <div className="text-center mb-16 sm:mb-20 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#FFD100]/[0.06] rounded-full border border-[#FFD100]/10 mb-6">
              <Star className="h-3.5 w-3.5 text-[#FFD100]" />
              <span className="text-[#D6D6D6]/50 font-bold text-xs uppercase tracking-wider">Testimonios</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight mb-5 leading-tight">
              Lo que dicen nuestros{' '}
              <span className="text-[#FFD100]">clientes</span>
            </h2>
            <p className="text-[#D6D6D6]/35 text-lg leading-relaxed">
              Miles de empresas confían en Billify para su facturación diaria
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {testimonials.map((testimonial, idx) => (
              <div
                key={idx}
                className="group bg-[#2A2A2A] rounded-2xl p-8 border border-[#333533]/50 hover:border-[#FFD100]/20 transition-all duration-500"
              >
                {/* Stars */}
                <div className="flex items-center gap-1 mb-5">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 text-[#FFD100] fill-[#FFD100]" />
                  ))}
                </div>

                <p className="text-[#D6D6D6]/60 leading-relaxed mb-8 text-[15px]">
                  &ldquo;{testimonial.content}&rdquo;
                </p>

                <div className="flex items-center gap-3 pt-5 border-t border-[#333533]/50">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#FFD100] to-[#FFEE32] rounded-full flex items-center justify-center shadow-md shadow-[#FFD100]/10">
                    <span className="text-[#202020] font-bold text-sm">
                      {testimonial.name.charAt(0)}
                    </span>
                  </div>
                  <div>
                    <p className="font-bold text-white text-sm">{testimonial.name}</p>
                    <p className="text-[#FFD100]/50 text-xs font-medium">{testimonial.role}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════ CTA SECTION ═══════════════ */}
      <section className="relative py-20 sm:py-28 px-4 bg-[#FAFAF8] overflow-hidden">
        {/* Background blobs */}
        <div className="absolute top-0 left-1/4 w-[400px] h-[400px] bg-[#FFD100]/8 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-[300px] h-[300px] bg-[#FFEE32]/6 rounded-full blur-[80px] pointer-events-none" />

        <div className="relative max-w-3xl mx-auto text-center">
          {/* Gold accent dots */}
          <div className="flex items-center justify-center gap-2 mb-8">
            <div className="w-1 h-1 bg-[#FFD100]/40 rounded-full" />
            <div className="w-1.5 h-1.5 bg-[#FFD100]/60 rounded-full" />
            <div className="w-2 h-2 bg-[#FFD100] rounded-full" />
            <div className="w-1.5 h-1.5 bg-[#FFD100]/60 rounded-full" />
            <div className="w-1 h-1 bg-[#FFD100]/40 rounded-full" />
          </div>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-[#202020] tracking-tight mb-6 leading-tight">
            ¿Listo para transformar{' '}
            <br className="hidden sm:block" />
            tu facturación?
          </h2>
          <p className="text-[#333533]/50 text-lg mb-10 max-w-xl mx-auto leading-relaxed">
            Únete a miles de empresas dominicanas que ya confían en Billify para su facturación electrónica.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="group bg-gradient-to-r from-[#FFD100] to-[#FFEE32] text-[#202020] font-bold px-10 py-4.5 rounded-2xl flex items-center gap-3 shadow-xl shadow-[#FFD100]/20 hover:shadow-2xl hover:shadow-[#FFD100]/30 hover:scale-[1.02] active:scale-[0.98] transition-all duration-300 text-base"
            >
              <span>Comenzar Prueba Gratuita</span>
              <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform duration-200" />
            </Link>
            <span className="text-[#333533]/30 text-sm font-medium">14 días gratis • Sin tarjeta</span>
          </div>
        </div>
      </section>

      {/* ═══════════════ FOOTER ═══════════════ */}
      <footer className="bg-[#202020] pt-16 pb-8 px-4">
        {/* Top gold line */}
        <div className="h-px bg-gradient-to-r from-transparent via-[#FFD100]/20 to-transparent mb-16" />

        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8 mb-12">

            {/* Company */}
            <div className="sm:col-span-2 lg:col-span-1">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-9 h-9 bg-gradient-to-br from-[#FFD100] to-[#FFEE32] rounded-lg flex items-center justify-center shadow-md shadow-[#FFD100]/10">
                  <span className="text-[#202020] font-black text-base">B</span>
                </div>
                <span className="text-lg font-black text-white tracking-tight">
                  Billi<span className="text-[#FFD100]">fy</span>
                </span>
              </div>
              <p className="text-[#D6D6D6]/30 text-sm leading-relaxed max-w-xs">
                Sistema de facturación electrónica para República Dominicana. Cumple con la DGII sin complicaciones.
              </p>
            </div>

            {/* Product */}
            <div>
              <h4 className="text-[#D6D6D6]/60 font-bold text-xs uppercase tracking-widest mb-5">Producto</h4>
              <ul className="space-y-3">
                <li><a href="#features" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Características</a></li>
                <li><a href="#benefits" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Beneficios</a></li>
                <li><a href="#" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Demo</a></li>
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="text-[#D6D6D6]/60 font-bold text-xs uppercase tracking-widest mb-5">Empresa</h4>
              <ul className="space-y-3">
                <li><a href="#" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Sobre Nosotros</a></li>
                <li><a href="#" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Blog</a></li>
                <li><a href="#" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">Contacto</a></li>
              </ul>
            </div>

            {/* Contact */}
            <div>
              <h4 className="text-[#D6D6D6]/60 font-bold text-xs uppercase tracking-widest mb-5">Contacto</h4>
              <ul className="space-y-4">
                <li className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#FFD100]/[0.06] border border-[#FFD100]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Mail className="h-3.5 w-3.5 text-[#FFD100]/60" />
                  </div>
                  <a href="mailto:hola@billify.do" className="text-[#D6D6D6]/35 hover:text-[#FFD100] text-sm font-medium transition-colors duration-200">
                    hola@billify.do
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#FFD100]/[0.06] border border-[#FFD100]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Phone className="h-3.5 w-3.5 text-[#FFD100]/60" />
                  </div>
                  <span className="text-[#D6D6D6]/35 text-sm font-medium">809-555-BILL</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-[#FFD100]/[0.06] border border-[#FFD100]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <MapPin className="h-3.5 w-3.5 text-[#FFD100]/60" />
                  </div>
                  <span className="text-[#D6D6D6]/35 text-sm font-medium">Santo Domingo, RD</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="pt-8 border-t border-[#333533]/30">
            <p className="text-center text-[#D6D6D6]/20 text-sm font-medium">
              © 2026 Billify. Sistema de Facturación Electrónica para República Dominicana
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
