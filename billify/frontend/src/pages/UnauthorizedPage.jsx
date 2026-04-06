import { Link } from 'react-router-dom'
import { Building2, Home, LogIn, ShieldAlert } from 'lucide-react'

import { useCompanyScope } from '../hooks/useCompanyScope'
import { useAuthStore } from '../store/authStore'

export default function UnauthorizedPage() {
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
      ? 'Ir a empresas'
      : 'Volver al panel'

  const Icon = !user ? LogIn : needsCompanyOnboarding ? Building2 : Home

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center">
        <ShieldAlert className="h-24 w-24 text-red-600 mx-auto mb-4" />
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Acceso No Autorizado
        </h1>
        <p className="text-gray-600 mb-8">
          {needsCompanyOnboarding
            ? 'Primero necesitas crear o unirte a una empresa para continuar.'
            : 'No tienes permisos para acceder a esta página.'}
        </p>
        <Link to={target} className="btn btn-primary inline-flex items-center space-x-2">
          <Icon className="h-5 w-5" />
          <span>{label}</span>
        </Link>
      </div>
    </div>
  )
}
