export const digitsOnly = (value) => String(value ?? '').replace(/\D/g, '')

export const limitDigits = (value, maxDigits) => digitsOnly(value).slice(0, maxDigits)

export const formatDominicanPhone = (value) => {
  const numbers = limitDigits(value, 10)
  if (numbers.length <= 3) return numbers
  if (numbers.length <= 6) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`
  return `${numbers.slice(0, 3)}-${numbers.slice(3, 6)}-${numbers.slice(6)}`
}

export const formatCedula = (value) => {
  const numbers = limitDigits(value, 11)
  if (numbers.length <= 3) return numbers
  if (numbers.length <= 10) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`
  return `${numbers.slice(0, 3)}-${numbers.slice(3, 10)}-${numbers.slice(10)}`
}

export const formatRNC = (value) => {
  const numbers = limitDigits(value, 9)
  if (numbers.length <= 3) return numbers
  if (numbers.length <= 8) return `${numbers.slice(0, 3)}-${numbers.slice(3)}`
  return `${numbers.slice(0, 3)}-${numbers.slice(3, 8)}-${numbers.slice(8)}`
}

export const formatPositiveInteger = (value, maxDigits = 9) => {
  const numbers = limitDigits(value, maxDigits)
  return numbers || ''
}

export const formatMoneyInput = (value, { maxIntegers = 10, decimals = 2 } = {}) => {
  const normalized = String(value ?? '').replace(',', '.')
  const filtered = normalized.replace(/[^\d.]/g, '')
  const [rawInteger = '', rawDecimal = ''] = filtered.split('.')
  const integerPart = rawInteger.slice(0, maxIntegers)
  const decimalPart = rawDecimal.slice(0, decimals)

  if (!filtered.includes('.')) return integerPart
  return `${integerPart}.${decimalPart}`
}
