import { useEffect, useState } from 'react'

import { configuracionApi } from './useApi'
import {
  COMPANY_SETTINGS_UPDATED_EVENT,
  DEFAULT_COMPANY_SETTINGS,
  getStoredCompanySettings,
  normalizeCompanySettings,
  persistCompanySettings,
} from '../utils/companySettings'

const COMPANY_SETTINGS_CACHE_TTL = 5 * 60 * 1000
const companySettingsCache = new Map()
const companySettingsRequests = new Map()

const getCachedCompanySettingsEntry = (companyId) => {
  if (!companyId) return null

  const cachedEntry = companySettingsCache.get(String(companyId))
  if (!cachedEntry) return null

  if (Date.now() - cachedEntry.cachedAt > COMPANY_SETTINGS_CACHE_TTL) {
    companySettingsCache.delete(String(companyId))
    return null
  }

  return cachedEntry
}

const setCachedCompanySettingsEntry = (companyId, settings, meta = { company_persisted: true }) => {
  if (!companyId) return

  companySettingsCache.set(String(companyId), {
    settings: normalizeCompanySettings(settings),
    meta,
    cachedAt: Date.now(),
  })
}

const loadCompanySettingsRequest = async (companyId) => {
  const cacheKey = String(companyId)
  if (companySettingsRequests.has(cacheKey)) {
    return companySettingsRequests.get(cacheKey)
  }

  const requestPromise = (async () => {
    const result = await configuracionApi.getPreferences(companyId)
    if (!result.success) throw new Error(result.error || 'Error loading company settings')

    const nextSettings = persistCompanySettings(
      companyId,
      result.data?.company_settings || DEFAULT_COMPANY_SETTINGS
    )
    const nextMeta = result.data?.meta || { company_persisted: true }

    setCachedCompanySettingsEntry(companyId, nextSettings, nextMeta)

    return {
      settings: nextSettings,
      meta: nextMeta,
    }
  })()

  companySettingsRequests.set(cacheKey, requestPromise)

  try {
    return await requestPromise
  } finally {
    companySettingsRequests.delete(cacheKey)
  }
}

export const useCompanySettings = (companyId, { enabled = true } = {}) => {
  const normalizedCompanyId = companyId ? Number(companyId) : null
  const [companySettings, setCompanySettings] = useState(() => getStoredCompanySettings(normalizedCompanyId))
  const [meta, setMeta] = useState({ company_persisted: true })
  const [isLoading, setIsLoading] = useState(Boolean(normalizedCompanyId && enabled))

  useEffect(() => {
    const localSettings = getStoredCompanySettings(normalizedCompanyId)
    setCompanySettings(localSettings)

    if (!normalizedCompanyId || !enabled) {
      setMeta({ company_persisted: true })
      setIsLoading(false)
      return undefined
    }

    const cachedEntry = getCachedCompanySettingsEntry(normalizedCompanyId)
    if (cachedEntry) {
      setCompanySettings(cachedEntry.settings)
      setMeta(cachedEntry.meta)
      setIsLoading(false)
      return undefined
    }

    let cancelled = false

    const loadCompanySettings = async () => {
      setIsLoading(true)

      try {
        const result = await loadCompanySettingsRequest(normalizedCompanyId)

        if (!cancelled) {
          setCompanySettings(result.settings)
          setMeta(result.meta)
        }
      } catch (error) {
        console.error('Error loading company settings:', error)
        if (!cancelled) {
          setCompanySettings(localSettings)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    loadCompanySettings()

    return () => {
      cancelled = true
    }
  }, [enabled, normalizedCompanyId])

  useEffect(() => {
    const handleSettingsUpdated = (event) => {
      if (String(event.detail?.companyId) !== String(normalizedCompanyId)) return
      const nextSettings = normalizeCompanySettings(event.detail?.settings)
      setCachedCompanySettingsEntry(normalizedCompanyId, nextSettings, meta)
      setCompanySettings(nextSettings)
    }

    window.addEventListener(COMPANY_SETTINGS_UPDATED_EVENT, handleSettingsUpdated)
    return () => {
      window.removeEventListener(COMPANY_SETTINGS_UPDATED_EVENT, handleSettingsUpdated)
    }
  }, [meta, normalizedCompanyId])

  return {
    companySettings,
    isLoading,
    meta,
  }
}
