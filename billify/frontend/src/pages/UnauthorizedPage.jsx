import { Link } from 'react-router-dom'
import { ShieldAlert, Home } from 'lucide-react'

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="text-center">
        <ShieldAlert className="h-24 w-24 text-red-600 mx-auto mb-4" />
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          Acceso No Autorizado
        </h1>
        <p className="text-gray-600 mb-8">
          No tienes permisos para acceder a esta página.
        </p>
        <Link to="/dashboard" className="btn btn-primary inline-flex items-center space-x-2">
          <Home className="h-5 w-5" />
          <span>Volver al Dashboard</span>
        </Link>
      </div>
    </div>
  )
}
