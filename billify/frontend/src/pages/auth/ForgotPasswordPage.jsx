import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { Mail, ArrowLeft, Send, CheckCircle } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'

const forgotPasswordSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
})

export default function ForgotPasswordPage() {
  const [isLoading, setIsLoading] = useState(false)
  const [emailSent, setEmailSent] = useState(false)
  const { resetPassword } = useAuthStore()

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
  })

  const onSubmit = async (data) => {
    setIsLoading(true)
    try {
      await resetPassword(data.email)
      setEmailSent(true)
      toast.success('¡Email enviado! Revisa tu bandeja de entrada.')
    } catch (error) {
      console.error('Reset password error:', error)
      toast.error(error.message || 'Error al enviar el email')
    } finally {
      setIsLoading(false)
    }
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
          {!emailSent ? (
            <>
              {/* Header */}
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-dark-DEFAULT mb-2">
                  ¿Olvidaste tu contraseña?
                </h2>
                <p className="text-dark-light">
                  No te preocupes. Ingresa tu correo electrónico y te enviaremos un link para restablecer tu contraseña.
                </p>
              </div>

              {/* Form */}
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                {/* Email */}
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">
                    <Mail className="inline h-4 w-4 mr-2" />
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
                  className={`w-full px-4 py-3 border-2 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition ${
                    errors.email ? 'border-red-500' : 'border-secondary-300'
                  }`}
                    placeholder="usuario@empresa.com"
                    disabled={isLoading}
                  />
                  {errors.email && (
                    <p className="mt-1 text-sm text-red-600">{errors.email.message}</p>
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
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-dark-DEFAULT"></div>
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5" />
                      <span>Enviar Link de Recuperación</span>
                    </>
                  )}
                </button>
              </form>
            </>
          ) : (
            <>
              {/* Success Message */}
              <div className="text-center py-8">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <CheckCircle className="h-12 w-12 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-dark-DEFAULT mb-4">
                  ¡Email Enviado!
                </h2>
                <p className="text-dark-light mb-2">
                  Hemos enviado un link de recuperación a:
                </p>
                <p className="text-primary-600 font-bold mb-6">
                  {getValues('email')}
                </p>
                <div className="bg-primary-50 border-2 border-primary-200 rounded-lg p-4 mb-6">
                  <p className="text-sm text-dark-light">
                    📧 Revisa tu bandeja de entrada y haz clic en el link para restablecer tu contraseña.
                  </p>
                </div>
                <p className="text-sm text-dark-light">
                  ¿No recibiste el email?{' '}
                  <button 
                    onClick={() => {
                      setEmailSent(false)
                      handleSubmit(onSubmit)()
                    }}
                    className="text-primary-600 hover:text-primary-700 font-bold"
                  >
                    Reenviar
                  </button>
                </p>
              </div>
            </>
          )}

          {/* Back to Login */}
          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="inline-flex items-center text-dark-light hover:text-dark-DEFAULT font-semibold transition"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Volver al inicio de sesión
            </Link>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-dark-light mt-8">
          © 2025 Billify. Sistema de Facturación Electrónica para República Dominicana
        </p>
      </div>
    </div>
  )
}
