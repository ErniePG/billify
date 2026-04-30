import { useEffect, useMemo } from 'react'

import { useAuthStore } from '../store/authStore'
import { useCompanySettings } from './useCompanySettings'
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

    const hasMembershipHints = Boolean(Number(user?.company_id || 0) || user?.companies?.length)
    const shouldForceRetry = initialized && companies.length === 0 && hasMembershipHints

    loadCompanies(user, shouldForceRetry ? { force: true } : undefined)
  }, [companies.length, initialized, loadCompanies, reset, user])

  useEffect(() => {
    if (!initialized || activeCompanyId || companies.length === 0) return

    setActiveCompanyId(companies[0].id)
  }, [activeCompanyId, companies, initialized, setActiveCompanyId])

  const isSuperAdmin = useMemo(() => isSuperAdminUser(user), [user])
  const activeCompany = useMemo(
    () => companies.find((company) => Number(company.id) === Number(activeCompanyId)) || null,
    [companies, activeCompanyId]
  )
  const activeCompanyRole = useMemo(
    () => resolveCompanyRole(activeCompany, isSuperAdmin),
    [activeCompany, isSuperAdmin]
  )
  const { companySettings } = useCompanySettings(activeCompanyId, {
    enabled: Boolean(activeCompanyId),
  })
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
    () => getCompanyAccess(activeCompanyRole, {
      isSuperAdmin,
      permissionOverrides: companySettings.permission_overrides,
    }),
    [activeCompanyRole, companySettings.permission_overrides, isSuperAdmin]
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
