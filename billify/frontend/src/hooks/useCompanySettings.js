import { useEffect, useState } from 'react'

import { configuracionApi } from './useApi'
import {
  COMPANY_SETTINGS_UPDATED_EVENT,
  DEFAULT_COMPANY_SETTINGS,
  getStoredCompanySettings,
  normalizeCompanySettings,
  persistCompanySettings,
} from '../utils/companySettings'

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

    let cancelled = false

    const loadCompanySettings = async () => {
      setIsLoading(true)

      try {
        const result = await configuracionApi.getPreferences(normalizedCompanyId)
        if (!result.success) throw new Error(result.error || 'Error loading company settings')

        const nextSettings = persistCompanySettings(
          normalizedCompanyId,
          result.data?.company_settings || DEFAULT_COMPANY_SETTINGS
        )

        if (!cancelled) {
          setCompanySettings(nextSettings)
          setMeta(result.data?.meta || { company_persisted: true })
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
      setCompanySettings(normalizeCompanySettings(event.detail?.settings))
    }

    window.addEventListener(COMPANY_SETTINGS_UPDATED_EVENT, handleSettingsUpdated)
    return () => {
      window.removeEventListener(COMPANY_SETTINGS_UPDATED_EVENT, handleSettingsUpdated)
    }
  }, [normalizedCompanyId])

  return {
    companySettings,
    isLoading,
    meta,
  }
}
