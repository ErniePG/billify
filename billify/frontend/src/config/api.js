const LOCAL_APP_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1'])

const normalizeConfiguredApiUrl = (configuredUrl) => {
  if (!configuredUrl || typeof window === 'undefined') {
    return configuredUrl
  }

  try {
    const normalizedUrl = new URL(configuredUrl, window.location.origin)
    const isLocalApp = LOCAL_APP_HOSTNAMES.has(window.location.hostname)
    const isLoopbackApi = LOCAL_APP_HOSTNAMES.has(normalizedUrl.hostname)

    if (isLocalApp && isLoopbackApi) {
      normalizedUrl.hostname = '127.0.0.1'
    }

    return normalizedUrl.toString()
  } catch {
    return configuredUrl
  }
}

export const API_URL = normalizeConfiguredApiUrl(import.meta.env.VITE_API_URL) || '/api'
