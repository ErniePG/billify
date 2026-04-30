const buildFallbackErrorMessage = (response) => {
  const suffix = response.statusText ? `: ${response.statusText}` : ''
  return `Error ${response.status}${suffix}`
}

export const parseApiResponse = async (response) => {
  const contentType = response.headers.get('content-type') || ''

  if (contentType.toLowerCase().includes('application/json')) {
    return response.json()
  }

  const rawText = await response.text()
  const text = rawText.trim()

  if (!text) {
    return response.ok
      ? { success: true }
      : { success: false, error: buildFallbackErrorMessage(response) }
  }

  const normalizedText = /^\s*</.test(text) ? buildFallbackErrorMessage(response) : text

  return response.ok
    ? { success: true, data: normalizedText, message: normalizedText }
    : { success: false, error: normalizedText }
}