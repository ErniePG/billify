import { useEffect, useRef, useState } from 'react'
import { useNavigate, Link, useLocation, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Mail, Lock, LogIn, Eye, EyeOff } from 'lucide-react'
import GoogleAuthButton from '../../components/auth/GoogleAuthButton'
import { useAuthStore } from '../../store/authStore'

const loginSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
})

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { signIn, signInWithGoogle, user, loading } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const oauthErrorHandledRef = useRef(false)

  const nextPath = searchParams.get('next') || location.state?.from?.pathname || '/app'

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
  })

  useEffect(() => {
    if (!loading && user) {
      navigate(nextPath, { replace: true })
    }
  }, [loading, navigate, nextPath, user])

  useEffect(() => {
    const oauthError = searchParams.get('error_description') || searchParams.get('error')

    if (!oauthError || oauthErrorHandledRef.current) {
      return
    }

    oauthErrorHandledRef.current = true
    toast.error(oauthError.replace(/\+/g, ' '))

    const safeNext = searchParams.get('next')
    navigate(safeNext ? `/login?next=${encodeURIComponent(safeNext)}` : '/login', { replace: true })
  }, [navigate, searchParams])

  const onSubmit = async (data) => {
    setIsLoading(true)
    try {
      await signIn(data.email, data.password)
      toast.success('¡Bienvenido a Billify!')
      navigate(nextPath, { replace: true })
    } catch (error) {
      console.error('Login error:', error)
      toast.error(error.message || 'Error al iniciar sesión')
    } finally {
      setIsLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true)

    try {
      const redirectTo = `${window.location.origin}/login?next=${encodeURIComponent(nextPath)}`
      await signInWithGoogle({ redirectTo })
    } catch (error) {
      console.error('Google login error:', error)
      toast.error(error.message || 'No se pudo iniciar sesión con Google')
      setIsGoogleLoading(false)
    }
  }

  const isSubmitting = isLoading || isGoogleLoading

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">

      {/* ===== LEFT SIDE — LOGIN FORM ===== */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 sm:px-12 lg:px-20 relative">
        {/* Subtle dot-grid background */}
        <div className="absolute inset-0 bg-[radial-gradient(#D6D6D6_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.15] pointer-events-none" />

        <div className="w-full max-w-md relative z-10">

          {/* Logo & Brand */}
          <div className="mb-10 text-center">
            <img
              src="/branding/billify-logo.png"
              alt="Billify"
              className="h-44 sm:h-48 w-auto max-w-[360px] mx-auto drop-shadow-md mb-3"
              onError={(e) => {
                if (!e.target.dataset.fallbackTried) {
                  e.target.dataset.fallbackTried = 'true'
                  e.target.src = '/billify-logo.png'
                  return
                }
                e.target.style.display = 'none'
                e.target.nextSibling.style.display = 'block'
              }}
            />
            <div className="hidden">
              <h1 className="text-3xl font-black text-[#202020] tracking-tight">Billify</h1>
            </div>
            <p className="text-[#333533]/50 mt-1 text-sm font-medium tracking-wide">
              Sistema de Facturación Electrónica
            </p>
          </div>

          {/* Card */}
          <div className="bg-white rounded-3xl shadow-[0_8px_60px_-12px_rgba(0,0,0,0.12)] p-8 sm:p-10 border border-[#D6D6D6]/30">
            <h2 className="text-xl font-bold text-[#202020] mb-1 text-center">Iniciar Sesión</h2>
            <p className="text-[#333533]/40 text-sm mb-6 text-center">
              Ingresa con tu correo o continúa con Google
            </p>

            <div className="space-y-4">
              <GoogleAuthButton
                onClick={handleGoogleSignIn}
                disabled={isSubmitting}
                isLoading={isGoogleLoading}
                label="Continuar con Google"
              />

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#D6D6D6]/70" />
                <span className="text-[11px] font-bold uppercase tracking-[0.24em] text-[#333533]/35">
                  o sigue con correo
                </span>
                <div className="h-px flex-1 bg-[#D6D6D6]/70" />
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5 mt-6">

              {/* Email */}
              <div>
                <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2.5">
                  <Mail className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                  Correo Electrónico
                </label>
                <input
                  type="text"
                  {...register('email')}
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="email"
                  spellCheck={false}
                  className={`w-full px-4 py-3.5 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                    errors.email ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                  }`}
                  placeholder="usuario@empresa.com"
                  disabled={isSubmitting}
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs text-red-500 font-medium">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2.5">
                  <Lock className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...register('password')}
                    className={`w-full px-4 py-3.5 pr-12 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                      errors.password ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                    }`}
                    placeholder="••••••••"
                    disabled={isSubmitting}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-[#333533]/30 hover:text-[#FFD100] transition-colors duration-200"
                    disabled={isSubmitting}
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
                {errors.password && (
                  <p className="mt-1.5 text-xs text-red-500 font-medium">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Forgot Password Link */}
              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-sm text-[#333533]/50 hover:text-[#FFD100] font-semibold transition-colors duration-200"
                >
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-gradient-to-r from-[#FFD100] to-[#FFEE32] hover:from-[#FFEE32] hover:to-[#FFD100] text-[#202020] font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2.5 transition-all duration-300 shadow-lg shadow-[#FFD100]/25 hover:shadow-xl hover:shadow-[#FFD100]/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none group active:scale-[0.98]"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-[#202020]/20 border-t-[#202020]" />
                    <span>Iniciando sesión...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-5 w-5 group-hover:translate-x-0.5 transition-transform duration-200" />
                    <span>Iniciar Sesión</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-[#333533]/45">
              Si tu correo ya está asociado a Google en Supabase, podrás entrar en un clic.
            </p>

            {/* Register Link */}
            <div className="mt-8 text-center">
              <p className="text-sm text-[#333533]/40">
                ¿No tienes una cuenta?{' '}
                <Link
                  to="/register"
                  className="text-[#202020] hover:text-[#FFD100] font-bold transition-colors duration-200 underline decoration-[#FFD100]/30 underline-offset-2 hover:decoration-[#FFD100]"
                >
                  Regístrate aquí
                </Link>
              </p>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-[#333533]/30 mt-8 font-medium">
            © 2025 Billify. Sistema de Facturación Electrónica para República Dominicana
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE — DECORATIVE PANEL ===== */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] bg-[#202020] relative overflow-hidden items-center justify-center">

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#202020] via-[#2a2a2a] to-[#1a1a1a]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,209,0,0.08),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(255,238,50,0.05),transparent_60%)]" />

        {/* Subtle grid */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,209,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,209,0,0.03)_1px,transparent_1px)] [background-size:48px_48px]" />

        {/* ---- Central content ---- */}
        <div className="relative z-10 text-center px-8 xl:px-12 max-w-xl w-full">

          {/* Dashboard SVG Illustration */}
          <div className="mx-auto mb-10 w-full max-w-[420px]">
            <svg viewBox="0 0 420 280" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-2xl">
              <rect x="0" y="0" width="420" height="280" rx="16" fill="#2a2a2a" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.2" />
              <rect x="0" y="0" width="420" height="36" rx="16" fill="#333533" />
              <rect x="0" y="16" width="420" height="20" fill="#333533" />
              <circle cx="20" cy="18" r="5" fill="#ff5f57" />
              <circle cx="36" cy="18" r="5" fill="#febc2e" />
              <circle cx="52" cy="18" r="5" fill="#28c840" />
              <text x="210" y="22" textAnchor="middle" fill="#D6D6D6" fontSize="10" fontFamily="system-ui" opacity="0.5">Billify — Dashboard</text>

              <rect x="0" y="36" width="72" height="244" fill="#262626" />
              <rect x="0" y="264" width="72" height="16" rx="0" fill="#262626" />
              <rect x="16" y="52" width="40" height="6" rx="3" fill="#FFD100" opacity="0.8" />
              <rect x="16" y="68" width="32" height="4" rx="2" fill="#D6D6D6" opacity="0.15" />
              <rect x="16" y="82" width="36" height="4" rx="2" fill="#D6D6D6" opacity="0.15" />
              <rect x="16" y="96" width="28" height="4" rx="2" fill="#D6D6D6" opacity="0.15" />
              <rect x="16" y="110" width="34" height="4" rx="2" fill="#D6D6D6" opacity="0.15" />
              <rect x="16" y="130" width="20" height="3" rx="1.5" fill="#FFD100" opacity="0.3" />
              <rect x="16" y="142" width="32" height="4" rx="2" fill="#D6D6D6" opacity="0.1" />
              <rect x="16" y="156" width="28" height="4" rx="2" fill="#D6D6D6" opacity="0.1" />

              <rect x="86" y="48" width="100" height="56" rx="8" fill="#333533" />
              <text x="98" y="66" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.5">Ingresos</text>
              <text x="98" y="82" fill="#FFEE32" fontSize="14" fontWeight="bold" fontFamily="system-ui">$1.2M</text>
              <text x="98" y="95" fill="#28c840" fontSize="7" fontFamily="system-ui">↑ 23.5%</text>

              <rect x="196" y="48" width="100" height="56" rx="8" fill="#333533" />
              <text x="208" y="66" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.5">Facturas</text>
              <text x="208" y="82" fill="white" fontSize="14" fontWeight="bold" fontFamily="system-ui">2,847</text>
              <text x="208" y="95" fill="#28c840" fontSize="7" fontFamily="system-ui">↑ 12.3%</text>

              <rect x="306" y="48" width="100" height="56" rx="8" fill="#333533" />
              <text x="318" y="66" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.5">Clientes</text>
              <text x="318" y="82" fill="white" fontSize="14" fontWeight="bold" fontFamily="system-ui">542</text>
              <text x="318" y="95" fill="#FFD100" fontSize="7" fontFamily="system-ui">+18 este mes</text>

              <rect x="86" y="116" width="210" height="114" rx="8" fill="#333533" />
              <text x="98" y="134" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.5">Ventas Mensuales</text>
              <rect x="108" y="178" width="16" height="40" rx="3" fill="#FFD100" opacity="0.4" />
              <rect x="132" y="162" width="16" height="56" rx="3" fill="#FFD100" opacity="0.5" />
              <rect x="156" y="170" width="16" height="48" rx="3" fill="#FFD100" opacity="0.45" />
              <rect x="180" y="152" width="16" height="66" rx="3" fill="#FFD100" opacity="0.6" />
              <rect x="204" y="158" width="16" height="60" rx="3" fill="#FFD100" opacity="0.55" />
              <rect x="228" y="142" width="16" height="76" rx="3" fill="#FFEE32" opacity="0.9" />
              <rect x="252" y="148" width="16" height="70" rx="3" fill="#FFD100" opacity="0.65" />
              <line x1="100" y1="218" x2="278" y2="218" stroke="#D6D6D6" strokeWidth="0.5" strokeOpacity="0.15" />

              <rect x="306" y="116" width="100" height="114" rx="8" fill="#333533" />
              <text x="318" y="134" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.5">Tendencia</text>
              <path d="M318 200 L330 188 L342 192 L354 176 L366 180 L378 164 L390 168" stroke="#FFD100" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M318 200 L330 188 L342 192 L354 176 L366 180 L378 164 L390 168 L390 218 L318 218 Z" fill="#FFD100" fillOpacity="0.08" />
              <circle cx="390" cy="168" r="3" fill="#FFEE32" />

              <rect x="86" y="242" width="320" height="28" rx="6" fill="#333533" />
              <rect x="96" y="250" width="8" height="8" rx="2" fill="#FFD100" opacity="0.6" />
              <rect x="112" y="251" width="60" height="4" rx="2" fill="#D6D6D6" opacity="0.2" />
              <rect x="112" y="258" width="40" height="3" rx="1.5" fill="#D6D6D6" opacity="0.1" />
              <rect x="340" y="252" width="50" height="5" rx="2.5" fill="#FFD100" opacity="0.15" />
              <text x="352" y="258" fill="#FFD100" fontSize="6" fontFamily="system-ui" opacity="0.6">$4,250.00</text>
            </svg>
          </div>

          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-16 h-px bg-gradient-to-r from-transparent to-[#FFD100]/40" />
            <div className="w-1.5 h-1.5 bg-[#FFD100] rounded-full shadow-sm shadow-[#FFD100]/50" />
            <div className="w-16 h-px bg-gradient-to-l from-transparent to-[#FFD100]/40" />
          </div>

          <h2 className="text-2xl xl:text-3xl font-bold text-white mb-3 tracking-tight">
            Tu negocio, bajo control total
          </h2>
          <p className="text-[#D6D6D6]/50 text-sm leading-relaxed max-w-sm mx-auto">
            Dashboard en tiempo real, analíticas, reportes y gestión de comprobantes fiscales en un solo lugar.
          </p>

          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              e-NCF
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              DGII
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              Analíticas
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              Reportes
            </span>
          </div>
        </div>

        <div className="absolute top-0 right-0 w-40 h-40 pointer-events-none">
          <div className="absolute top-6 right-6 w-20 h-px bg-gradient-to-l from-[#FFD100]/30 to-transparent" />
          <div className="absolute top-6 right-6 w-px h-20 bg-gradient-to-b from-[#FFD100]/30 to-transparent" />
        </div>
        <div className="absolute bottom-0 left-0 w-40 h-40 pointer-events-none">
          <div className="absolute bottom-6 left-6 w-20 h-px bg-gradient-to-r from-[#FFD100]/30 to-transparent" />
          <div className="absolute bottom-6 left-6 w-px h-20 bg-gradient-to-t from-[#FFD100]/30 to-transparent" />
        </div>
      </div>
    </div>
  )
}
