/**
 * Preferencias de usuario del frontend.
 * Se usan para aplicar experiencia local inmediata en la app.
 */

export const USER_PREFERENCES_STORAGE_KEY = 'billify.user_preferences'

export const DEFAULT_USER_PREFERENCES = {
  theme: 'light',
  density: 'comfortable',
  language: 'es-DO',
  date_format: 'dd/mm/yyyy',
  sidebar_collapsed: false,
  reduce_motion: false,
  show_dashboard_totals: true,
  email_notifications: true,
  invoice_notifications: true,
  payment_notifications: true,
  report_notifications: true,
  marketing_notifications: false,
}

export const normalizeUserPreferences = (preferences = {}) => ({
  ...DEFAULT_USER_PREFERENCES,
  ...(preferences || {}),
})

export const getStoredUserPreferences = () => {
  if (typeof window === 'undefined') return { ...DEFAULT_USER_PREFERENCES }

  try {
    const raw = localStorage.getItem(USER_PREFERENCES_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_USER_PREFERENCES }
    return normalizeUserPreferences(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_USER_PREFERENCES }
  }
}

export const persistUserPreferences = (preferences = {}) => {
  const normalized = normalizeUserPreferences(preferences)

  if (typeof window !== 'undefined') {
    localStorage.setItem(USER_PREFERENCES_STORAGE_KEY, JSON.stringify(normalized))
    window.dispatchEvent(new CustomEvent('billify:user-preferences', { detail: normalized }))
  }

  return normalized
}

export const applyUserPreferences = (preferences = {}) => {
  const normalized = normalizeUserPreferences(preferences)

  if (typeof document !== 'undefined') {
    document.body.classList.toggle('billify-reduce-motion', Boolean(normalized.reduce_motion))
    document.body.classList.toggle('billify-density-compact', normalized.density === 'compact')
    document.body.setAttribute('data-billify-theme', normalized.theme)
    document.documentElement.lang = normalized.language || 'es-DO'
  }

  return normalized
}

export const saveAndApplyUserPreferences = (preferences = {}) => {
  const normalized = persistUserPreferences(preferences)
  return applyUserPreferences(normalized)
}
