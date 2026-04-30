export const INVOICE_OVERDUE_POLICIES = {
  MARK_OVERDUE: 'mark_overdue',
  AUTO_CANCEL: 'auto_cancel',
}

export const PAYMENT_TERM_PRESETS = [0, 15, 30, 45, 60, 90]

export const PAYMENT_TERM_PRESET_OPTIONS = [
  { value: '0', label: 'Pago inmediato' },
  { value: '15', label: '15 dias' },
  { value: '30', label: '30 dias' },
  { value: '45', label: '45 dias' },
  { value: '60', label: '60 dias' },
  { value: '90', label: '90 dias' },
  { value: 'custom', label: 'Personalizado' },
]

export const OVERDUE_POLICY_OPTIONS = [
  {
    value: INVOICE_OVERDUE_POLICIES.MARK_OVERDUE,
    label: 'Marcar como vencida',
    description: 'La factura se mantiene pendiente de cobro y pasa a estado vencida.',
  },
  {
    value: INVOICE_OVERDUE_POLICIES.AUTO_CANCEL,
    label: 'Cancelar automaticamente',
    description: 'La factura se cierra al vencerse y no acepta nuevos cobros.',
  },
]

export const normalizePaymentTermsDays = (value, fallback = 0) => {
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.max(0, Math.min(parsed, 365))
}

export const normalizeOverduePolicy = (value, fallback = INVOICE_OVERDUE_POLICIES.MARK_OVERDUE) => (
  value === INVOICE_OVERDUE_POLICIES.AUTO_CANCEL ? INVOICE_OVERDUE_POLICIES.AUTO_CANCEL : fallback
)

export const getPaymentTermPresetValue = (days) => (
  PAYMENT_TERM_PRESETS.includes(Number(days)) ? String(Number(days)) : 'custom'
)

export const describePaymentCondition = (days) => {
  const normalizedDays = normalizePaymentTermsDays(days)
  if (normalizedDays <= 0) return 'Pago inmediato contra entrega.'
  if (normalizedDays === 1) return 'Pago a 1 dia calendario desde la fecha de emision.'
  return `Pago a ${normalizedDays} dias calendario desde la fecha de emision.`
}

export const describeOverduePolicy = (policy) => (
  normalizeOverduePolicy(policy) === INVOICE_OVERDUE_POLICIES.AUTO_CANCEL
    ? 'Si no se recibe el pago dentro del plazo acordado, la factura se cancelara automaticamente y no admitira nuevos cobros.'
    : 'Si no se recibe el pago dentro del plazo acordado, la factura pasara a estado vencida hasta regularizarse.'
)

export const buildInvoiceTermsText = ({ paymentTermsDays, overduePolicy, extraTerms = '' }) => {
  const parts = [
    describePaymentCondition(paymentTermsDays),
    describeOverduePolicy(overduePolicy),
  ]

  const cleanedExtraTerms = String(extraTerms || '').trim()
  if (cleanedExtraTerms) {
    parts.push(cleanedExtraTerms)
  }

  return parts.join(' ').trim()
}

export const getDaysBetweenDates = (issueDate, dueDate) => {
  if (!issueDate || !dueDate) return 0

  const issue = new Date(`${issueDate}T00:00:00`)
  const due = new Date(`${dueDate}T00:00:00`)
  const diffMs = due.getTime() - issue.getTime()

  if (!Number.isFinite(diffMs)) return 0
  return Math.max(0, Math.round(diffMs / 86400000))
}
