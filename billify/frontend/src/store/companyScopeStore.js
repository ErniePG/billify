import { create } from 'zustand'

import { empresasApi } from '../hooks/useApi'

const ACTIVE_COMPANY_STORAGE_PREFIX = 'billify_active_company_id'
let companiesLoadPromise = null
let companiesLoadUserId = null
let companiesLoadSequence = 0

const buildStorageKey = (userIdentifier) =>
  userIdentifier ? `${ACTIVE_COMPANY_STORAGE_PREFIX}:${userIdentifier}` : ACTIVE_COMPANY_STORAGE_PREFIX

const readStoredActiveCompanyId = (userIdentifier) => {
  const raw = localStorage.getItem(buildStorageKey(userIdentifier))
  if (!raw) return null
  const parsed = Number(raw)
  return Number.isFinite(parsed) ? parsed : null
}

const persistActiveCompanyId = (userIdentifier, companyId) => {
  if (!companyId) {
    localStorage.removeItem(buildStorageKey(userIdentifier))
    return
  }
  localStorage.setItem(buildStorageKey(userIdentifier), String(companyId))
}

const normalizeApiCompanies = (companies = []) =>
  (companies || []).map((company) => ({
    ...company,
    id: Number(company.id),
    my_role: company.is_owner ? 'owner' : company.my_role || company.company_role || null,
    is_owner: Boolean(company.is_owner),
  }))

const normalizeProfileCompanies = (memberships = []) =>
  (memberships || [])
    .map((membership) => {
      const company = membership.companies || {}
      const companyId = Number(membership.company_id || company.id)
      if (!companyId) return null

      return {
        id: companyId,
        legal_name: company.legal_name || membership.legal_name || 'Empresa',
        trade_name: company.trade_name || membership.trade_name || '',
        rnc: company.rnc || membership.rnc || '',
        logo_url: company.logo_url || membership.logo_url || '',
        my_role: membership.is_owner ? 'owner' : membership.company_role || membership.my_role || null,
        is_owner: Boolean(membership.is_owner),
      }
    })
    .filter(Boolean)

const resolveNextActiveCompanyId = (companies, user, preferredCompanyId = null) => {
  const companyIds = companies.map((company) => Number(company.id))
  const storedCompanyId = preferredCompanyId ?? readStoredActiveCompanyId(user?.id)
  const fallbackCompanyId = Number(user?.company_id || 0) || null

  if (storedCompanyId && companyIds.includes(Number(storedCompanyId))) return Number(storedCompanyId)
  if (fallbackCompanyId && companyIds.includes(fallbackCompanyId)) return fallbackCompanyId
  return companyIds[0] || null
}

export const useCompanyScopeStore = create((set, get) => ({
  companies: [],
  activeCompanyId: null,
  loading: false,
  initialized: false,
  userId: null,

  reset: () => {
    companiesLoadSequence += 1
    companiesLoadPromise = null
    companiesLoadUserId = null
    set({
      companies: [],
      activeCompanyId: null,
      loading: false,
      initialized: false,
      userId: null,
    })
  },

  setActiveCompanyId: (companyId) => {
    const normalizedCompanyId = Number(companyId) || null
    const currentUserId = get().userId
    const companyExists = get().companies.some((company) => Number(company.id) === normalizedCompanyId)

    if (!normalizedCompanyId || !companyExists) {
      persistActiveCompanyId(currentUserId, null)
      set({ activeCompanyId: null })
      return
    }

    persistActiveCompanyId(currentUserId, normalizedCompanyId)
    set({ activeCompanyId: normalizedCompanyId })
  },

  loadCompanies: async (user, { force = false, preferredCompanyId = null } = {}) => {
    if (!user?.id) {
      get().reset()
      return []
    }

    const currentState = get()
    const hasMembershipHints = Boolean(Number(user?.company_id || 0) || user?.companies?.length)

    if (
      !force &&
      currentState.initialized &&
      currentState.userId === user.id &&
      (currentState.companies.length > 0 || !hasMembershipHints)
    ) {
      return currentState.companies
    }

    if (!force && companiesLoadPromise && companiesLoadUserId === user.id) {
      return companiesLoadPromise
    }

    if (currentState.userId && currentState.userId !== user.id) {
      set({
        companies: [],
        activeCompanyId: null,
        loading: true,
        initialized: false,
        userId: user.id,
      })
    } else {
      set({ loading: true, userId: user.id })
    }

    const requestId = ++companiesLoadSequence
    companiesLoadUserId = user.id

    companiesLoadPromise = (async () => {
      try {
        const result = await empresasApi.getAll()
        const companies =
          result?.success && Array.isArray(result.data) && result.data.length > 0
            ? normalizeApiCompanies(result.data)
            : normalizeProfileCompanies(user?.companies)

        const activeCompanyId = resolveNextActiveCompanyId(companies, user, preferredCompanyId)
        persistActiveCompanyId(user.id, activeCompanyId)

        if (requestId === companiesLoadSequence) {
          set({
            companies,
            activeCompanyId,
            loading: false,
            initialized: true,
            userId: user.id,
          })
        }

        return companies
      } catch (error) {
        const fallbackCompanies = normalizeProfileCompanies(user?.companies)
        const activeCompanyId = resolveNextActiveCompanyId(fallbackCompanies, user, preferredCompanyId)
        persistActiveCompanyId(user.id, activeCompanyId)

        if (requestId === companiesLoadSequence) {
          set({
            companies: fallbackCompanies,
            activeCompanyId,
            loading: false,
            initialized: true,
            userId: user.id,
          })
        }

        return fallbackCompanies
      } finally {
        if (requestId === companiesLoadSequence) {
          companiesLoadPromise = null
          companiesLoadUserId = null
        }
      }
    })()

    return companiesLoadPromise
  },
}))
