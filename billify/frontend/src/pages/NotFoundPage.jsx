import { Link } from 'react-router-dom'
import { Building2, Home, LogIn } from 'lucide-react'

import { useCompanyScope } from '../hooks/useCompanyScope'
import { useAuthStore } from '../store/authStore'

export default function NotFoundPage() {
  const { user } = useAuthStore()
  const { needsCompanyOnboarding } = useCompanyScope()

  const target = !user
    ? '/login'
    : needsCompanyOnboarding
      ? '/app/empresas'
      : '/app/dashboard'

  const label = !user
    ? 'Ir a iniciar sesion'
    : needsCompanyOnboarding
      ? 'Crear mi empresa'
      : 'Volver al panel'

  const Icon = !user ? LogIn : needsCompanyOnboarding ? Building2 : Home

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center">
        <h1 className="text-9xl font-bold text-primary-600">404</h1>
        <h2 className="text-3xl font-semibold text-gray-900 mt-4">
          Página no encontrada
        </h2>
        <p className="text-gray-600 mt-2 mb-8">
          Lo sentimos, la página que buscas no existe.
        </p>
        <Link to={target} className="btn btn-primary inline-flex items-center space-x-2">
          <Icon className="h-5 w-5" />
          <span>{label}</span>
        </Link>
      </div>
    </div>
  )
}
