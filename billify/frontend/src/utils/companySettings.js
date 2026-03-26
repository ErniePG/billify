export const COMPANY_SETTINGS_STORAGE_PREFIX = 'billify.company_settings.'
export const COMPANY_SETTINGS_UPDATED_EVENT = 'billify:company-settings-updated'

export const DEFAULT_COMPANY_SETTINGS = {
  currency: 'RD$',
  tax_rate: 18,
  payment_terms_days: 30,
  default_invoice_notes: '',
  invoice_footer: 'Gracias por confiar en Billify.',
  email_reply_to: '',
  email_cc: '',
  email_signature: '',
  auto_send_invoice: false,
  attach_pdf_to_email: true,
  send_payment_receipt: true,
}

export const COMPANY_CURRENCY_OPTIONS = [
  { value: 'RD$', label: 'Peso dominicano (RD$)' },
  { value: 'US$', label: 'Dolar estadounidense (US$)' },
  { value: '€', label: 'Euro (€)' },
]

const CURRENCY_ALIASES = {
  'RD$': 'RD$',
  DOP: 'RD$',
  'US$': 'US$',
  USD: 'US$',
  '$ USD': 'US$',
  '€': '€',
  EUR: '€',
}

export const normalizeCompanySettings = (settings = {}) => {
  const merged = { ...DEFAULT_COMPANY_SETTINGS, ...(settings || {}) }
  const normalizedCurrency = CURRENCY_ALIASES[merged.currency] || merged.currency || DEFAULT_COMPANY_SETTINGS.currency
  const taxRate = Number.parseFloat(merged.tax_rate)
  const paymentTermsDays = Number.parseInt(merged.payment_terms_days, 10)

  return {
    ...merged,
    currency: normalizedCurrency,
    tax_rate: Number.isFinite(taxRate) ? taxRate : DEFAULT_COMPANY_SETTINGS.tax_rate,
    payment_terms_days: Number.isFinite(paymentTermsDays)
      ? paymentTermsDays
      : DEFAULT_COMPANY_SETTINGS.payment_terms_days,
  }
}

export const getCompanySettingsStorageKey = (companyId) => (
  `${COMPANY_SETTINGS_STORAGE_PREFIX}${companyId}`
)

export const getStoredCompanySettings = (companyId) => {
  if (!companyId) return { ...DEFAULT_COMPANY_SETTINGS }

  try {
    const raw = localStorage.getItem(getCompanySettingsStorageKey(companyId))
    if (!raw) return { ...DEFAULT_COMPANY_SETTINGS }
    return normalizeCompanySettings(JSON.parse(raw))
  } catch {
    return { ...DEFAULT_COMPANY_SETTINGS }
  }
}

export const persistCompanySettings = (companyId, settings) => {
  const normalized = normalizeCompanySettings(settings)
  if (!companyId) return normalized

  localStorage.setItem(getCompanySettingsStorageKey(companyId), JSON.stringify(normalized))
  window.dispatchEvent(new CustomEvent(COMPANY_SETTINGS_UPDATED_EVENT, {
    detail: { companyId: String(companyId), settings: normalized },
  }))
  return normalized
}
