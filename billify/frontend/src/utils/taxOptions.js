export const ITBIS_RATE_OPTIONS = [
  { value: 18, label: '18%' },
  { value: 16, label: '16%' },
]

export const normalizeItbisRate = (value, fallback = 18) => {
  const numericValue = Number(value)
  const numericFallback = Number(fallback)

  if (ITBIS_RATE_OPTIONS.some((option) => option.value === numericValue)) {
    return numericValue
  }

  return ITBIS_RATE_OPTIONS.some((option) => option.value === numericFallback)
    ? numericFallback
    : 18
}
