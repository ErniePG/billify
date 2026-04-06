import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Mail, Lock, User, Phone, UserPlus, Eye, EyeOff } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

const registerSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  confirmPassword: z.string(),
  first_name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres'),
  last_name: z.string().min(2, 'El apellido debe tener al menos 2 caracteres'),
  phone: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
})

export default function RegisterPage() {
  const navigate = useNavigate()
  const { signUp } = useAuthStore()
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
  })

const onSubmit = async (data) => {
  setIsLoading(true)
  try {
    const registerData = { ...data }
    delete registerData.confirmPassword
    await signUp(registerData.email, registerData.password, {
      first_name: registerData.first_name,
      last_name: registerData.last_name,
      phone: registerData.phone,
    })

    toast.success('¡Cuenta creada! Revisa tu email para confirmar y luego crea tu primera empresa.')
    navigate('/login', { replace: true })
  } catch (error) {
    console.error('Register error:', error)
    toast.error(error.message || 'Error al crear la cuenta')
  } finally {
    setIsLoading(false)
  }
}

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-white">

      {/* ===== LEFT SIDE — REGISTER FORM ===== */}
      <div className="flex-1 flex items-center justify-center px-6 py-10 sm:px-12 lg:px-16 xl:px-20 relative">
        {/* Subtle dot-grid background */}
        <div className="absolute inset-0 bg-[radial-gradient(#D6D6D6_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.15] pointer-events-none" />

        <div className="w-full max-w-lg relative z-10">

          {/* Logo & Brand */}
          <div className="mb-8 text-center">
            <img
              src="/branding/billify-logo.png"
              alt="Billify"
              className="h-36 sm:h-40 w-auto max-w-[320px] mx-auto drop-shadow-md mb-3"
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
            <h2 className="text-xl font-bold text-[#202020] mb-1 text-center">Crear Cuenta</h2>
            <p className="text-[#333533]/40 text-sm mb-7 text-center">
              Completa tus datos para comenzar a facturar
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

              {/* Name Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* First Name */}
                <div>
                  <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                    <User className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                    Nombre
                  </label>
                  <input
                    type="text"
                    {...register('first_name')}
                    className={`w-full px-4 py-3 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                      errors.first_name ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                    }`}
                    placeholder="Juan"
                    disabled={isLoading}
                  />
                  {errors.first_name && (
                    <p className="mt-1.5 text-xs text-red-500 font-medium">
                      {errors.first_name.message}
                    </p>
                  )}
                </div>

                {/* Last Name */}
                <div>
                  <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                    <User className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                    Apellido
                  </label>
                  <input
                    type="text"
                    {...register('last_name')}
                    className={`w-full px-4 py-3 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                      errors.last_name ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                    }`}
                    placeholder="Pérez"
                    disabled={isLoading}
                  />
                  {errors.last_name && (
                    <p className="mt-1.5 text-xs text-red-500 font-medium">
                      {errors.last_name.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                  <Mail className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                  Correo Electrónico
                </label>
                <input
                  type="email"
                  {...register('email')}
                  className={`w-full px-4 py-3 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                    errors.email ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                  }`}
                  placeholder="usuario@empresa.com"
                  disabled={isLoading}
                />
                {errors.email && (
                  <p className="mt-1.5 text-xs text-red-500 font-medium">
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                  <Phone className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                  Teléfono
                  <span className="ml-1.5 text-[10px] font-normal normal-case tracking-normal text-[#333533]/35">(Opcional)</span>
                </label>
                <input
                  type="tel"
                  {...register('phone')}
                  className="w-full px-4 py-3 bg-[#FAFAFA] border-2 border-[#E8E8E8] rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px]"
                  placeholder="809-555-5555"
                  disabled={isLoading}
                />
              </div>

              {/* Password Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Password */}
                <div>
                  <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                    <Lock className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                    Contraseña
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      {...register('password')}
                      className={`w-full px-4 py-3 pr-11 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                        errors.password ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                      }`}
                      placeholder="••••••••"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#333533]/30 hover:text-[#FFD100] transition-colors duration-200"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4.5 w-4.5" />
                      ) : (
                        <Eye className="h-4.5 w-4.5" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1.5 text-xs text-red-500 font-medium">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="flex items-center text-[11px] font-bold text-[#333533]/70 uppercase tracking-widest mb-2">
                    <Lock className="h-3.5 w-3.5 mr-2 text-[#FFD100]" />
                    Confirmar
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      {...register('confirmPassword')}
                      className={`w-full px-4 py-3 pr-11 bg-[#FAFAFA] border-2 rounded-xl text-[#202020] placeholder-[#333533]/25 focus:outline-none focus:ring-2 focus:ring-[#FFD100]/50 focus:border-[#FFD100] focus:bg-white transition-all duration-200 text-[16px] ${
                        errors.confirmPassword ? 'border-red-400 bg-red-50/50' : 'border-[#E8E8E8]'
                      }`}
                      placeholder="••••••••"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#333533]/30 hover:text-[#FFD100] transition-colors duration-200"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4.5 w-4.5" />
                      ) : (
                        <Eye className="h-4.5 w-4.5" />
                      )}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1.5 text-xs text-red-500 font-medium">
                      {errors.confirmPassword.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full bg-gradient-to-r from-[#FFD100] to-[#FFEE32] hover:from-[#FFEE32] hover:to-[#FFD100] text-[#202020] font-bold py-4 px-6 rounded-xl flex items-center justify-center gap-2.5 transition-all duration-300 shadow-lg shadow-[#FFD100]/25 hover:shadow-xl hover:shadow-[#FFD100]/40 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none group active:scale-[0.98] mt-6"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-[#202020]/20 border-t-[#202020]" />
                    <span>Creando cuenta...</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-5 w-5 group-hover:translate-x-0.5 transition-transform duration-200" />
                    <span>Crear Cuenta</span>
                  </>
                )}
              </button>
            </form>

            {/* Login Link */}
            <div className="mt-7 text-center">
              <p className="text-sm text-[#333533]/40">
                ¿Ya tienes una cuenta?{' '}
                <Link
                  to="/login"
                  className="text-[#202020] hover:text-[#FFD100] font-bold transition-colors duration-200 underline decoration-[#FFD100]/30 underline-offset-2 hover:decoration-[#FFD100]"
                >
                  Inicia sesión aquí
                </Link>
              </p>
            </div>
          </div>

          {/* Footer */}
          <p className="text-center text-xs text-[#333533]/30 mt-6 font-medium">
            © 2025 Billify. Sistema de Facturación Electrónica para República Dominicana
          </p>
        </div>
      </div>

      {/* ===== RIGHT SIDE — DECORATIVE PANEL ===== */}
      <div className="hidden lg:flex lg:w-[42%] xl:w-[45%] bg-[#202020] relative overflow-hidden items-center justify-center">

        {/* Gradient overlays */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#202020] via-[#2a2a2a] to-[#1a1a1a]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,209,0,0.08),transparent_60%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(255,238,50,0.05),transparent_60%)]" />

        {/* Subtle grid */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,209,0,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,209,0,0.03)_1px,transparent_1px)] [background-size:48px_48px]" />

        {/* ---- Central content ---- */}
        <div className="relative z-10 text-center px-8 xl:px-12 max-w-xl w-full">

          {/* Invoice SVG Illustration */}
          <div className="mx-auto mb-10 w-full max-w-[360px]">
            <svg viewBox="0 0 360 420" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-2xl">
              {/* Main invoice paper */}
              <rect x="40" y="20" width="280" height="380" rx="12" fill="#2a2a2a" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.25" />

              {/* Inner paper area */}
              <rect x="52" y="32" width="256" height="356" rx="8" fill="#303030" />

              {/* Header stripe */}
              <rect x="52" y="32" width="256" height="56" rx="8" fill="#FFD100" fillOpacity="0.1" />
              <rect x="52" y="80" width="256" height="8" fill="#303030" />

              {/* Billify logo area in header */}
              <rect x="68" y="44" width="36" height="36" rx="8" fill="#FFD100" fillOpacity="0.15" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.3" />
              <text x="86" y="68" textAnchor="middle" fill="#FFD100" fontSize="16" fontWeight="bold" fontFamily="system-ui">B</text>

              {/* Company name */}
              <text x="116" y="58" fill="#D6D6D6" fontSize="11" fontWeight="bold" fontFamily="system-ui" opacity="0.9">BILLIFY</text>
              <text x="116" y="72" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.35">Facturación Electrónica</text>

              {/* Invoice badge */}
              <rect x="234" y="46" width="62" height="24" rx="6" fill="#FFD100" fillOpacity="0.12" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.25" />
              <text x="265" y="62" textAnchor="middle" fill="#FFD100" fontSize="8" fontWeight="bold" fontFamily="system-ui">FACTURA</text>

              {/* Invoice number & date */}
              <text x="68" y="108" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.35">No. Factura</text>
              <text x="68" y="120" fill="#FFEE32" fontSize="10" fontWeight="bold" fontFamily="system-ui">B01-00004827</text>

              <text x="220" y="108" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.35">Fecha</text>
              <text x="220" y="120" fill="#D6D6D6" fontSize="9" fontFamily="system-ui" opacity="0.7">04/03/2026</text>

              {/* e-NCF badge */}
              <rect x="68" y="132" width="52" height="18" rx="4" fill="#FFD100" fillOpacity="0.08" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.15" />
              <text x="94" y="144" textAnchor="middle" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui">e-NCF</text>

              {/* RNC */}
              <text x="130" y="144" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.35">RNC: 1-31-12345-6</text>

              {/* Divider line */}
              <line x1="68" y1="160" x2="292" y2="160" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.15" />

              {/* Client section */}
              <text x="68" y="176" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui" opacity="0.6">CLIENTE</text>
              <rect x="68" y="182" width="120" height="5" rx="2.5" fill="#D6D6D6" opacity="0.15" />
              <rect x="68" y="192" width="80" height="4" rx="2" fill="#D6D6D6" opacity="0.1" />

              {/* Table header */}
              <rect x="68" y="210" width="224" height="22" rx="4" fill="#FFD100" fillOpacity="0.06" />
              <text x="78" y="224" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui" opacity="0.7">DESCRIPCIÓN</text>
              <text x="192" y="224" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui" opacity="0.7">CANT.</text>
              <text x="230" y="224" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui" opacity="0.7">PRECIO</text>
              <text x="272" y="224" fill="#FFD100" fontSize="7" fontWeight="bold" fontFamily="system-ui" opacity="0.7">TOTAL</text>

              {/* Table row 1 */}
              <rect x="78" y="240" width="80" height="4" rx="2" fill="#D6D6D6" opacity="0.2" />
              <text x="198" y="245" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">3</text>
              <text x="230" y="245" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">$450</text>
              <text x="272" y="245" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.7">$1,350</text>

              {/* Table row 2 */}
              <rect x="78" y="258" width="64" height="4" rx="2" fill="#D6D6D6" opacity="0.15" />
              <text x="198" y="263" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">1</text>
              <text x="230" y="263" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">$800</text>
              <text x="272" y="263" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.7">$800</text>

              {/* Table row 3 */}
              <rect x="78" y="276" width="72" height="4" rx="2" fill="#D6D6D6" opacity="0.12" />
              <text x="198" y="281" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">5</text>
              <text x="230" y="281" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.5">$120</text>
              <text x="272" y="281" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.7">$600</text>

              {/* Divider before totals */}
              <line x1="200" y1="296" x2="292" y2="296" stroke="#D6D6D6" strokeWidth="0.5" strokeOpacity="0.15" />

              {/* Subtotal */}
              <text x="210" y="312" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.4">Subtotal</text>
              <text x="272" y="312" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.6">$2,750.00</text>

              {/* ITBIS */}
              <text x="210" y="326" fill="#D6D6D6" fontSize="7" fontFamily="system-ui" opacity="0.4">ITBIS 18%</text>
              <text x="272" y="326" fill="#D6D6D6" fontSize="8" fontFamily="system-ui" opacity="0.6">$495.00</text>

              {/* Total */}
              <rect x="200" y="334" width="92" height="24" rx="5" fill="#FFD100" fillOpacity="0.1" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.2" />
              <text x="212" y="350" fill="#FFD100" fontSize="8" fontWeight="bold" fontFamily="system-ui">TOTAL</text>
              <text x="272" y="350" fill="#FFEE32" fontSize="10" fontWeight="bold" fontFamily="system-ui">$3,245.00</text>

              {/* Status stamp */}
              <rect x="68" y="330" width="56" height="22" rx="4" fill="#28c840" fillOpacity="0.1" stroke="#28c840" strokeWidth="0.5" strokeOpacity="0.3" />
              <text x="96" y="344" textAnchor="middle" fill="#28c840" fontSize="7" fontWeight="bold" fontFamily="system-ui">PAGADA ✓</text>

              {/* QR Code placeholder */}
              <rect x="68" y="362" width="28" height="28" rx="3" fill="#D6D6D6" fillOpacity="0.08" stroke="#D6D6D6" strokeWidth="0.5" strokeOpacity="0.1" />
              <rect x="72" y="366" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="78" y="366" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="84" y="366" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="72" y="372" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="84" y="372" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="72" y="378" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="78" y="378" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />
              <rect x="84" y="378" width="4" height="4" rx="0.5" fill="#D6D6D6" fillOpacity="0.15" />

              {/* Floating decoration: small dollar coins */}
              <circle cx="26" cy="80" r="14" fill="#FFD100" fillOpacity="0.06" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.12" />
              <text x="26" y="85" textAnchor="middle" fill="#FFD100" fontSize="12" fontFamily="system-ui" opacity="0.2">$</text>

              <circle cx="340" cy="140" r="10" fill="#FFD100" fillOpacity="0.05" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.1" />
              <text x="340" y="144" textAnchor="middle" fill="#FFD100" fontSize="9" fontFamily="system-ui" opacity="0.15">$</text>

              <circle cx="334" cy="350" r="16" fill="#FFD100" fillOpacity="0.04" stroke="#FFD100" strokeWidth="0.5" strokeOpacity="0.08" />
              <text x="334" y="356" textAnchor="middle" fill="#FFD100" fontSize="14" fontFamily="system-ui" opacity="0.12">$</text>

              <circle cx="20" cy="300" r="8" fill="#FFEE32" fillOpacity="0.04" stroke="#FFEE32" strokeWidth="0.5" strokeOpacity="0.08" />
              <text x="20" y="304" textAnchor="middle" fill="#FFEE32" fontSize="7" fontFamily="system-ui" opacity="0.12">$</text>
            </svg>
          </div>

          {/* Divider */}
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-16 h-px bg-gradient-to-r from-transparent to-[#FFD100]/40" />
            <div className="w-1.5 h-1.5 bg-[#FFD100] rounded-full shadow-sm shadow-[#FFD100]/50" />
            <div className="w-16 h-px bg-gradient-to-l from-transparent to-[#FFD100]/40" />
          </div>

          <h2 className="text-2xl xl:text-3xl font-bold text-white mb-3 tracking-tight">
            Factura como un profesional
          </h2>
          <p className="text-[#D6D6D6]/50 text-sm leading-relaxed max-w-sm mx-auto">
            Crea tu cuenta y empieza a generar facturas electrónicas con validez fiscal en minutos.
          </p>

          {/* Feature badges */}
          <div className="flex flex-wrap justify-center gap-3 mt-8">
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              e-NCF
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              DGII
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              ITBIS
            </span>
            <span className="px-5 py-2 bg-[#FFD100]/[0.07] text-[#FFD100] text-xs font-bold rounded-full border border-[#FFD100]/15 tracking-wide">
              RNC
            </span>
          </div>
        </div>

        {/* Corner accents */}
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
