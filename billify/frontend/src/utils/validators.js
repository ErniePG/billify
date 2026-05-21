/**
 * Frontend validation helpers.
 * Mirrors the main backend rules to provide immediate feedback.
 */

export const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/
export const EMAIL_VALIDATION_MESSAGE = 'Ingresa un correo valido. No uses espacios, tildes ni caracteres como la n con tilde.'
export const MAX_MONEY_VALUE = 9999999999.99

export const getEmailValidationMessage = (email, { required = false } = {}) => {
  const normalizedEmail = String(email ?? '').trim()

  if (!normalizedEmail) {
    return required ? 'El correo es obligatorio' : null
  }

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return EMAIL_VALIDATION_MESSAGE
  }

  return null
}

// ============================================================
// IDENTIFICACIONES DOMINICANAS
// ============================================================

export const isValidCedula = (cedula) => {
  if (!cedula) return false
  const clean = cedula.replace(/\D/g, '')
  return clean.length === 11
}

export const isValidRNC = (rnc) => {
  if (!rnc) return false
  const clean = rnc.replace(/\D/g, '')
  return clean.length === 9 || clean.length === 11
}

export const validateIdNumber = (idNumber, idType) => {
  if (!idNumber) return { valid: false, message: 'Identification number is required' }

  switch (idType) {
    case 'cedula':
      if (!isValidCedula(idNumber)) {
        return { valid: false, message: 'Invalid cedula. Must have 11 digits.' }
      }
      break
    case 'rnc':
      if (!isValidRNC(idNumber)) {
        return { valid: false, message: 'Invalid RNC. Must have 9 or 11 digits.' }
      }
      break
    case 'pasaporte':
    case 'otro':
      if (idNumber.trim().length < 4) {
        return { valid: false, message: 'Identification number too short.' }
      }
      break
    default:
      return { valid: false, message: 'Invalid id_type' }
  }

  return { valid: true, message: null }
}

// ============================================================
// CAMPOS GENERALES
// ============================================================

export const isValidEmail = (email) => getEmailValidationMessage(email) === null

export const isValidPhoneRD = (phone) => {
  if (!phone) return true
  const clean = phone.replace(/\D/g, '')
  if (clean.length === 10) {
    return ['809', '829', '849'].includes(clean.slice(0, 3))
  }
  if (clean.length === 11 && clean.startsWith('1')) return true
  return false
}

export const isValidPrice = (price) => {
  const val = parseFloat(price)
  return !isNaN(val) && val >= 0 && val <= MAX_MONEY_VALUE
}

export const getMoneyValidationMessage = (
  value,
  {
    label = 'El monto',
    required = false,
    allowEmpty = !required,
  } = {}
) => {
  const normalizedValue = String(value ?? '').trim()

  if (!normalizedValue) {
    if (allowEmpty) return null
    return `${label} es obligatorio`
  }

  const numericValue = Number.parseFloat(normalizedValue)
  if (!Number.isFinite(numericValue)) {
    return `${label} debe ser un numero valido`
  }

  if (numericValue < 0) {
    return `${label} no puede ser negativo`
  }

  if (numericValue > MAX_MONEY_VALUE) {
    return `${label} es demasiado alto. El maximo permitido es ${MAX_MONEY_VALUE.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}.`
  }

  return null
}

export const isValidQuantity = (quantity) => {
  const val = parseFloat(quantity)
  return !isNaN(val) && val > 0
}

export const isValidTaxRate = (taxRate) => {
  const val = parseFloat(taxRate)
  return !isNaN(val) && [16, 18].includes(val)
}

// ============================================================
// VALIDACIONES DE FORMULARIOS COMPLETOS
// ============================================================

export const validateCompanyForm = (data) => {
  const errors = {}

  if (!data.rnc) {
    errors.rnc = 'RNC is required'
  } else if (!isValidRNC(data.rnc)) {
    errors.rnc = 'Invalid RNC format (9 or 11 digits)'
  }

  if (!data.legal_name || data.legal_name.trim().length < 3) {
    errors.legal_name = 'Legal name must have at least 3 characters'
  }

  if (!['Normal', 'Simplificado'].includes(data.tax_regime)) {
    errors.tax_regime = 'Invalid tax regime'
  }

  const emailError = getEmailValidationMessage(data.email)
  if (emailError) {
    errors.email = emailError
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export const validateCustomerForm = (data) => {
  const errors = {}

  if (!['cedula', 'rnc', 'pasaporte', 'otro'].includes(data.id_type)) {
    errors.id_type = 'Invalid identification type'
  }

  const idValidation = validateIdNumber(data.id_number, data.id_type)
  if (!idValidation.valid) {
    errors.id_number = idValidation.message
  }

  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must have at least 2 characters'
  }

  if (data.customer_type && !['persona', 'empresa'].includes(data.customer_type)) {
    errors.customer_type = 'Invalid customer type'
  }

  const emailError = getEmailValidationMessage(data.email)
  if (emailError) {
    errors.email = emailError
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export const validateProductForm = (data) => {
  const errors = {}

  if (!data.code || data.code.trim().length === 0) {
    errors.code = 'Product code is required'
  }

  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Product name must have at least 2 characters'
  }

  const priceError = getMoneyValidationMessage(data.price, {
    label: 'El precio',
    required: true,
    allowEmpty: false,
  })
  if (priceError) {
    errors.price = priceError
  }

  const costError = getMoneyValidationMessage(data.cost, {
    label: 'El costo',
    required: false,
    allowEmpty: true,
  })
  if (costError) {
    errors.cost = costError
  }

  if (Number(data.cost || 0) > Number(data.price || 0)) {
    errors.cost = 'El costo no puede ser mayor que el precio'
  }

  if (!['producto', 'servicio'].includes(data.type)) {
    errors.type = 'Invalid product type'
  }

  if (data.tax_rate !== undefined && !isValidTaxRate(data.tax_rate)) {
    errors.tax_rate = 'Tax rate must be 16 or 18'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}

export const validateInvoiceItems = (items) => {
  const errors = []

  if (!items || items.length === 0) {
    errors.push('Invoice must have at least one item')
    return { valid: false, errors }
  }

  items.forEach((item, index) => {
    if (!item.product_id) {
      errors.push(`Item ${index + 1}: product is required`)
    }

    if (!isValidQuantity(item.quantity)) {
      errors.push(`Item ${index + 1}: quantity must be greater than 0`)
    }

    if (item.unit_price !== undefined && !isValidPrice(item.unit_price)) {
      errors.push(`Item ${index + 1}: invalid unit price`)
    }
  })

  return {
    valid: errors.length === 0,
    errors,
  }
}

export const validatePaymentForm = (data) => {
  const errors = {}

  if (!data.invoice_id) {
    errors.invoice_id = 'Invoice is required'
  }

  const amount = parseFloat(data.amount)
  if (isNaN(amount) || amount <= 0) {
    errors.amount = 'Payment amount must be greater than 0'
  }

  const validMethods = ['efectivo', 'tarjeta', 'transferencia', 'cheque']
  if (!validMethods.includes(data.payment_method)) {
    errors.payment_method = 'Invalid payment method'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  }
}
