import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Lock, Eye, EyeOff, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { supabase } from '../../config/supabase'

const resetPasswordSchema = z.object({
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
})

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [success, setSuccess] = useState(false)
  const [verifying, setVerifying] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const { updatePassword } = useAuthStore()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
  })

  // Verificar si hay error en la URL
  useEffect(() => {
    const hashParams = new URLSearchParams(location.hash.substring(1))
    const error = hashParams.get('error')
    const errorDescription = hashParams.get('error_description')
    
    if (error) {
      console.error('❌ Error en URL:', error, errorDescription)
      
      if (error === 'access_denied' || error.includes('otp_expired')) {
        setErrorMessage('El link ha expirado o ya fue usado. Solicita uno nuevo.')
        setTimeout(() => navigate('/forgot-password'), 3000)
        return
      }
    }
  }, [location, navigate])

  // Verificar sesión de recuperación
  useEffect(() => {
    const checkRecoverySession = async () => {
      try {
        console.log('🔍 Verificando sesión de recuperación...')
        
        // Esperar un momento para que Supabase procese los hash params
        await new Promise(resolve => setTimeout(resolve, 500))
        
        const { data: { session }, error } = await supabase.auth.getSession()
        
        console.log('Sesión obtenida:', session ? '✅ Existe' : '❌ No existe')
        
        if (error) {
          console.error('❌ Error obteniendo sesión:', error)
          setErrorMessage('Error al verificar el link')
          setTimeout(() => navigate('/forgot-password'), 2000)
          return
        }

        if (!session) {
          console.error('❌ No hay sesión activa')
          setErrorMessage('Link inválido o expirado')
          setTimeout(() => navigate('/forgot-password'), 2000)
          return
        }

        console.log('✅ Sesión de recuperación válida para:', session.user.email)
        setVerifying(false)
        
      } catch (error) {
        console.error('❌ Error verificando sesión:', error)
        setErrorMessage('Error al procesar el link')
        setTimeout(() => navigate('/forgot-password'), 2000)
      }
    }

    // Solo verificar si no hay error en la URL
    if (!errorMessage) {
      checkRecoverySession()
    }
  }, [navigate, errorMessage])

  const onSubmit = async (data) => {
    setIsLoading(true)
    try {
      console.log('🔄 Actualizando contraseña...')
      
      await updatePassword(data.password)
      
      console.log('✅ Contraseña actualizada')
      
      setSuccess(true)
      toast.success('¡Contraseña actualizada exitosamente!')
      
      // Redirigir al login después de 3 segundos
      setTimeout(() => {
        navigate('/login')
      }, 3000)
    } catch (error) {
      console.error('❌ Error:', error)
      
      let errorMsg = 'Error al actualizar la contraseña'
      
      if (error.message?.includes('session')) {
        errorMsg = 'La sesión ha expirado. Solicita un nuevo link.'
        setTimeout(() => navigate('/forgot-password'), 2000)
      } else if (error.message) {
        errorMsg = error.message
      }
      
      toast.error(errorMsg)
    } finally {
      setIsLoading(false)
    }
  }

  // Mostrar error si el link es inválido
  if (errorMessage) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-secondary-100 px-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-8">
            <div className="inline-flex w-16 h-16 bg-primary-500 rounded-2xl items-center justify-center shadow-lg mb-4">
              <span className="text-dark-DEFAULT font-bold text-3xl">B</span>
            </div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Billify</h1>
          </div>

          <div className="bg-white rounded-2xl shadow-2xl p-8 border-2 border-red-500">
            <div className="text-center">
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="h-12 w-12 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold text-dark-DEFAULT mb-4">
                Link Inválido
              </h2>
              <p className="text-dark-light mb-6">
                {errorMessage}
              </p>
              <button
                onClick={() => navigate('/forgot-password')}
                className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-lg transition"
              >
                Solicitar Nuevo Link
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // Mostrar loading mientras verifica
  if (verifying) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-secondary-100">
        <div className="text-center">
          <Loader2 className="h-12 w-12 text-primary-500 animate-spin mx-auto mb-4" />
          <p className="text-dark-light font-semibold">Verificando link de recuperación...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-primary-50 via-white to-secondary-100 px-4">
      <div className="max-w-md w-full">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 bg-primary-500 rounded-2xl items-center justify-center shadow-lg mb-4">
            <span className="text-dark-DEFAULT font-bold text-3xl">B</span>
          </div>
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Billify</h1>
          <p className="text-dark-light mt-2">Sistema de Facturación Electrónica</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-2xl p-8 border-2 border-primary-500">
          {!success ? (
            <>
              {/* Header */}
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-dark-DEFAULT mb-2">
                  Nueva Contraseña
                </h2>
                <p className="text-dark-light">
                  Ingresa tu nueva contraseña. Debe tener al menos 6 caracteres.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Password */}
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">
                    <Lock className="inline h-4 w-4 mr-2" />
                    Nueva Contraseña
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      {...register('password')}
                      className={`w-full px-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition ${
                        errors.password ? 'border-red-500' : 'border-secondary-300'
                      }`}
                      placeholder="••••••••"
                      disabled={isLoading}
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-light hover:text-dark-DEFAULT"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-sm text-red-600">{errors.password.message}</p>
                  )}
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">
                    <Lock className="inline h-4 w-4 mr-2" />
                    Confirmar Nueva Contraseña
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      {...register('confirmPassword')}
                      className={`w-full px-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition ${
                        errors.confirmPassword ? 'border-red-500' : 'border-secondary-300'
                      }`}
                      placeholder="••••••••"
                      disabled={isLoading}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-light hover:text-dark-DEFAULT"
                    >
                      {showConfirmPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errors.confirmPassword && (
                    <p className="mt-1 text-sm text-red-600">{errors.confirmPassword.message}</p>
                  )}
                </div>

                {/* Submit Button */}
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-4 rounded-lg flex items-center justify-center space-x-2 transition transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Actualizando...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-5 w-5" />
                      <span>Actualizar Contraseña</span>
                    </>
                  )}
                </button>
              </form>

              {/* Security Info */}
              <div className="mt-6 bg-primary-50 border-2 border-primary-200 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 text-primary-600 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-dark-DEFAULT mb-1">
                      Consejos de Seguridad:
                    </p>
                    <ul className="text-xs text-dark-light space-y-1">
                      <li>• Usa al menos 8 caracteres</li>
                      <li>• Combina letras, números y símbolos</li>
                      <li>• No uses información personal</li>
                    </ul>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Success Message */}
              <div className="text-center py-8">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="h-12 w-12 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-dark-DEFAULT mb-4">
                  ¡Contraseña Actualizada!
                </h2>
                <p className="text-dark-light mb-6">
                  Tu contraseña ha sido actualizada exitosamente.
                </p>
                <button
                  onClick={() => navigate('/login')}
                  className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-6 rounded-lg transition"
                >
                  Ir al Login
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-dark-light mt-8">
          © 2025 Billify. Sistema de Facturación Electrónica
        </p>
      </div>
    </div>
  )
}