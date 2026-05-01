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

const ALLOWED_THEMES = ['light', 'dark', 'system']
const ALLOWED_DENSITIES = ['comfortable', 'compact']
const ALLOWED_LANGUAGES = ['es-DO', 'en-US']
const ALLOWED_DATE_FORMATS = ['dd/mm/yyyy', 'mm/dd/yyyy', 'yyyy-mm-dd']

export const resolveUserTheme = (theme = DEFAULT_USER_PREFERENCES.theme) => {
  if (theme === 'system' && typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  return ALLOWED_THEMES.includes(theme) && theme !== 'system'
    ? theme
    : DEFAULT_USER_PREFERENCES.theme
}

export const normalizeUserPreferences = (preferences = {}) => {
  const merged = {
    ...DEFAULT_USER_PREFERENCES,
    ...(preferences || {}),
  }

  return {
    ...merged,
    theme: ALLOWED_THEMES.includes(merged.theme) ? merged.theme : DEFAULT_USER_PREFERENCES.theme,
    density: ALLOWED_DENSITIES.includes(merged.density) ? merged.density : DEFAULT_USER_PREFERENCES.density,
    language: ALLOWED_LANGUAGES.includes(merged.language) ? merged.language : DEFAULT_USER_PREFERENCES.language,
    date_format: ALLOWED_DATE_FORMATS.includes(merged.date_format)
      ? merged.date_format
      : DEFAULT_USER_PREFERENCES.date_format,
  }
}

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
  const resolvedTheme = resolveUserTheme(normalized.theme)

  if (typeof document !== 'undefined') {
    document.body.classList.toggle('billify-reduce-motion', Boolean(normalized.reduce_motion))
    document.body.classList.toggle('billify-density-compact', normalized.density === 'compact')
    document.body.setAttribute('data-billify-theme', resolvedTheme)
    document.body.setAttribute('data-billify-theme-mode', normalized.theme)
    document.documentElement.lang = normalized.language || 'es-DO'
    document.documentElement.classList.toggle('dark', resolvedTheme === 'dark')
  }

  return normalized
}

export const saveAndApplyUserPreferences = (preferences = {}) => {
  const normalized = persistUserPreferences(preferences)
  return applyUserPreferences(normalized)
}
