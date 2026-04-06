import { Navigate, useLocation } from 'react-router-dom'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { useAuthStore } from '../../store/authStore'

const SUPER_ADMIN_EMAIL = 'erniepichardog@gmail.com'

const normalizeRoleCandidates = (user) =>
  [user?.role?.name, user?.role, user?.user_metadata?.role, user?.user_metadata?.rol]
    .filter(Boolean)
    .map((role) => String(role).toLowerCase())

export default function ProtectedRoute({
  children,
  allowedRoles = [],
  requireSuperAdmin = false,
  requiredModule = null,
  allowWithoutCompany = false,
}) {
  const { user, loading } = useAuthStore()
  const {
    loadingCompanies,
    companiesInitialized,
    needsCompanyOnboarding,
    canAccessModule,
    hasCompanyAdminAccess,
  } = useCompanyScope()
  const location = useLocation()

  const shouldWaitForCompanyScope =
    Boolean(user) &&
    Boolean(requiredModule) &&
    (!companiesInitialized || (loadingCompanies && !needsCompanyOnboarding))

  if (loading || shouldWaitForCompanyScope) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-primary-600"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const isSuperAdmin =
    user?.is_super_admin === true ||
    String(user?.email || '').toLowerCase() === SUPER_ADMIN_EMAIL

  if (requireSuperAdmin && !isSuperAdmin) {
    return <Navigate to="/unauthorized" replace />
  }

  if (allowedRoles.length > 0) {
    const userRoles = normalizeRoleCandidates(user)
    const normalizedAllowedRoles = allowedRoles.map((role) => String(role).toLowerCase())

    if (!userRoles.some((role) => normalizedAllowedRoles.includes(role))) {
      return <Navigate to="/unauthorized" replace />
    }
  }

  if (requiredModule) {
    if (needsCompanyOnboarding) {
      if (allowWithoutCompany) {
        return children
      }

      return <Navigate to="/app/empresas" replace />
    }

    if (requiredModule === 'empresas') {
      if (!hasCompanyAdminAccess) {
        return <Navigate to="/unauthorized" replace />
      }

      return children
    }

    if (!canAccessModule(requiredModule)) {
      return <Navigate to="/unauthorized" replace />
    }
  }

  return children
}
