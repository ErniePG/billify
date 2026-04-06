import { useEffect, useMemo } from 'react'

import { useAuthStore } from '../store/authStore'
import { useCompanyScopeStore } from '../store/companyScopeStore'
import {
  COMPANY_ROLES,
  formatWorkspaceRoleLabel,
  getCompanyAccess,
  isSuperAdminUser,
  resolveCompanyRole,
} from '../utils/companyPermissions'

export const useCompanyScope = () => {
  const { user } = useAuthStore()
  const {
    companies,
    activeCompanyId,
    loading,
    initialized,
    loadCompanies,
    setActiveCompanyId,
    reset,
  } = useCompanyScopeStore()

  useEffect(() => {
    if (!user) {
      reset()
      return
    }

    loadCompanies(user)
  }, [user, loadCompanies, reset])

  const isSuperAdmin = useMemo(() => isSuperAdminUser(user), [user])
  const activeCompany = useMemo(
    () => companies.find((company) => Number(company.id) === Number(activeCompanyId)) || null,
    [companies, activeCompanyId]
  )
  const activeCompanyRole = useMemo(
    () => resolveCompanyRole(activeCompany, isSuperAdmin),
    [activeCompany, isSuperAdmin]
  )
  const activeCompanyRoleLabel = useMemo(
    () => formatWorkspaceRoleLabel(activeCompanyRole, isSuperAdmin),
    [activeCompanyRole, isSuperAdmin]
  )
  const hasCompanyAdminAccess = useMemo(
    () =>
      isSuperAdmin ||
      companies.some((company) => {
        const role = resolveCompanyRole(company, isSuperAdmin)
        return [COMPANY_ROLES.OWNER, COMPANY_ROLES.ADMIN].includes(role)
      }),
    [companies, isSuperAdmin]
  )
  const permissions = useMemo(
    () => getCompanyAccess(activeCompanyRole, { isSuperAdmin }),
    [activeCompanyRole, isSuperAdmin]
  )

  return {
    companies,
    activeCompanyId,
    activeCompany,
    activeCompanyRole,
    activeCompanyRoleLabel,
    loadingCompanies: loading,
    companiesInitialized: initialized,
    hasCompanies: companies.length > 0,
    needsCompanyOnboarding: initialized && !loading && companies.length === 0,
    isSuperAdmin,
    hasCompanyAdminAccess,
    permissions,
    canAccessModule: permissions.canAccessModule,
    can: permissions.can,
    setActiveCompanyId,
    refreshCompanies: (preferredCompanyId = null) => loadCompanies(user, { force: true, preferredCompanyId }),
  }
}
