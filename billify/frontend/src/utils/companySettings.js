import { buildDefaultPermissionOverrides, ALL_COMPANY_ROLES } from './companyPermissions'

export const COMPANY_SETTINGS_STORAGE_PREFIX = 'billify.company_settings.'
export const COMPANY_SETTINGS_UPDATED_EVENT = 'billify:company-settings-updated'

export const COMPANY_CURRENCY_OPTIONS = [
  { value: 'RD$', label: 'Peso dominicano (RD$)' },
  { value: 'US$', label: 'Dolar estadounidense (US$)' },
  { value: '€', label: 'Euro (€)' },
]

export const CURRENCY_ALIASES = {
  'RD$': 'RD$',
  DOP: 'RD$',
  'US$': 'US$',
  USD: 'US$',
  '$ USD': 'US$',
  '€': '€',
  EUR: '€',
}

export const DEFAULT_COMPANY_SETTINGS = {
  currency: 'RD$',
  tax_rate: 18,
  payment_terms_days: 30,
  default_overdue_policy: 'mark_overdue',
  default_invoice_notes: '',
  invoice_footer: 'Gracias por confiar en Billify.',
  default_retention_rate: 0,
  allow_tax_exempt_customers: true,
  supported_currencies: ['RD$'],
  exchange_rates: {},
  permission_overrides: buildDefaultPermissionOverrides(),
  email_reply_to: '',
  email_cc: '',
  email_signature: '',
  auto_send_invoice: false,
  attach_pdf_to_email: true,
  send_payment_receipt: true,
  invoice_email_subject_template: 'Factura {{invoice_number}} - {{company_name}}',
  invoice_email_message_template: [
    'Hola {{customer_name}},',
    '',
    'Adjuntamos la factura {{invoice_number}} emitida por {{company_name}} por un total de {{total}}.',
    '',
    'Fecha de vencimiento: {{due_date}}.',
    '',
    'Gracias por tu confianza.',
  ].join('\n'),
  payment_receipt_subject_template: 'Recibo de pago - Factura {{invoice_number}}',
  payment_receipt_message_template: [
    'Hola {{customer_name}},',
    '',
    'Confirmamos un pago de {{amount_paid}} aplicado a la factura {{invoice_number}} de {{company_name}}.',
    '',
    'Balance pendiente: {{pending_balance}}.',
    '',
    'Gracias por tu pago.',
  ].join('\n'),
  stripe_enabled: false,
  stripe_collect_invoice_payments: false,
  stripe_statement_descriptor: '',
}

const STRING_KEYS = [
  'default_invoice_notes',
  'invoice_footer',
  'email_reply_to',
  'email_cc',
  'email_signature',
  'invoice_email_subject_template',
  'invoice_email_message_template',
  'payment_receipt_subject_template',
  'payment_receipt_message_template',
  'stripe_statement_descriptor',
]

const BOOLEAN_KEYS = [
  'allow_tax_exempt_customers',
  'auto_send_invoice',
  'attach_pdf_to_email',
  'send_payment_receipt',
  'stripe_enabled',
  'stripe_collect_invoice_payments',
]

export const normalizeCurrencyValue = (value, fallback = DEFAULT_COMPANY_SETTINGS.currency) =>
  CURRENCY_ALIASES[value] || value || fallback

export const normalizeSupportedCurrencies = (value, baseCurrency = DEFAULT_COMPANY_SETTINGS.currency) => {
  const normalizedBaseCurrency = normalizeCurrencyValue(baseCurrency)
  const values = Array.isArray(value) ? value : []
  const normalized = values
    .map((item) => normalizeCurrencyValue(item, normalizedBaseCurrency))
    .filter(Boolean)

  if (!normalized.includes(normalizedBaseCurrency)) {
    normalized.unshift(normalizedBaseCurrency)
  }

  return [...new Set(normalized)]
}

export const normalizeExchangeRates = (
  value = {},
  baseCurrency = DEFAULT_COMPANY_SETTINGS.currency,
  supportedCurrencies = [DEFAULT_COMPANY_SETTINGS.currency]
) => {
  const normalizedBaseCurrency = normalizeCurrencyValue(baseCurrency)
  const normalizedSupportedCurrencies = normalizeSupportedCurrencies(
    supportedCurrencies,
    normalizedBaseCurrency
  )

  return normalizedSupportedCurrencies.reduce((accumulator, currency) => {
    if (currency === normalizedBaseCurrency) {
      accumulator[currency] = 1
      return accumulator
    }

    const candidate = Number.parseFloat(value?.[currency])
    accumulator[currency] = Number.isFinite(candidate) && candidate > 0 ? candidate : 1
    return accumulator
  }, {})
}

const normalizePermissionOverridesForSettings = (value) => {
  const normalized = buildDefaultPermissionOverrides()
  if (!value || typeof value !== 'object') return normalized

  Object.keys(normalized.modules).forEach((moduleKey) => {
    const roles = Array.isArray(value?.modules?.[moduleKey]) ? value.modules[moduleKey] : normalized.modules[moduleKey]
    normalized.modules[moduleKey] = roles
      .map((role) => String(role || '').trim().toLowerCase())
      .filter((role) => ALL_COMPANY_ROLES.includes(role))
  })

  Object.keys(normalized.permissions).forEach((permissionKey) => {
    const roles = Array.isArray(value?.permissions?.[permissionKey])
      ? value.permissions[permissionKey]
      : normalized.permissions[permissionKey]
    normalized.permissions[permissionKey] = roles
      .map((role) => String(role || '').trim().toLowerCase())
      .filter((role) => ALL_COMPANY_ROLES.includes(role))
  })

  return normalized
}

export const normalizeCompanySettings = (settings = {}) => {
  const merged = { ...DEFAULT_COMPANY_SETTINGS, ...(settings || {}) }

  STRING_KEYS.forEach((key) => {
    if (merged[key] == null) {
      merged[key] = DEFAULT_COMPANY_SETTINGS[key]
      return
    }
    merged[key] = String(merged[key])
  })

  BOOLEAN_KEYS.forEach((key) => {
    merged[key] = Boolean(merged[key])
  })

  const currency = normalizeCurrencyValue(merged.currency)
  const taxRate = Number.parseFloat(merged.tax_rate)
  const paymentTermsDays = Number.parseInt(merged.payment_terms_days, 10)
  const overduePolicy = String(merged.default_overdue_policy || '').trim().toLowerCase()
  const defaultRetentionRate = Number.parseFloat(merged.default_retention_rate)
  const supportedCurrencies = normalizeSupportedCurrencies(merged.supported_currencies, currency)
  const exchangeRates = normalizeExchangeRates(merged.exchange_rates, currency, supportedCurrencies)

  return {
    ...merged,
    currency,
    tax_rate: Number.isFinite(taxRate) ? taxRate : DEFAULT_COMPANY_SETTINGS.tax_rate,
    payment_terms_days: Number.isFinite(paymentTermsDays)
      ? paymentTermsDays
      : DEFAULT_COMPANY_SETTINGS.payment_terms_days,
    default_retention_rate: Number.isFinite(defaultRetentionRate)
      ? Math.min(Math.max(defaultRetentionRate, 0), 100)
      : DEFAULT_COMPANY_SETTINGS.default_retention_rate,
    default_overdue_policy: ['mark_overdue', 'auto_cancel'].includes(overduePolicy)
      ? overduePolicy
      : DEFAULT_COMPANY_SETTINGS.default_overdue_policy,
    supported_currencies: supportedCurrencies,
    exchange_rates: exchangeRates,
    permission_overrides: normalizePermissionOverridesForSettings(merged.permission_overrides),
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
