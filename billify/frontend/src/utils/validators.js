/**
 * Utilidades de Validación (Validators) — Frontend
 * Validaciones de formularios en el cliente.
 * Refleja las reglas del backend para dar feedback inmediato al usuario.
 */

// ============================================================
// IDENTIFICACIONES DOMINICANAS
// ============================================================

/**
 * Valida cédula dominicana (11 dígitos, provincias 001–032).
 * Campo: id_number con id_type='cedula' en customers.
 * @param {string} cedula
 * @returns {boolean}
 */
export const isValidCedula = (cedula) => {
  if (!cedula) return false
  const clean = cedula.replace(/\D/g, '')
  if (clean.length !== 11) return false
  const province = parseInt(clean.slice(0, 3))
  return province >= 1 && province <= 32
}

/**
 * Valida RNC dominicano (9 u 11 dígitos).
 * Campo: rnc en companies, o id_number con id_type='rnc' en customers.
 * @param {string} rnc
 * @returns {boolean}
 */
export const isValidRNC = (rnc) => {
  if (!rnc) return false
  const clean = rnc.replace(/\D/g, '')
  return clean.length === 9 || clean.length === 11
}

/**
 * Valida un número de identificación según su tipo.
 * id_type e id_number son los campos de la tabla customers.
 * @param {string} idNumber - id_number
 * @param {string} idType - id_type: 'cedula' | 'rnc' | 'pasaporte' | 'otro'
 * @returns {{ valid: boolean, message: string | null }}
 */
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

/**
 * Valida email.
 * @param {string} email
 * @returns {boolean}
 */
export const isValidEmail = (email) => {
  if (!email) return true // Email es opcional en la mayoría de entidades
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

/**
 * Valida teléfono dominicano.
 * Acepta: 809-XXX-XXXX, 829-XXX-XXXX, 849-XXX-XXXX y sin guiones.
 * @param {string} phone
 * @returns {boolean}
 */
export const isValidPhoneRD = (phone) => {
  if (!phone) return true // Teléfono es opcional
  const clean = phone.replace(/\D/g, '')
  if (clean.length === 10) {
    return ['809', '829', '849'].includes(clean.slice(0, 3))
  }
  if (clean.length === 11 && clean.startsWith('1')) return true
  return false
}

/**
 * Valida que un precio sea válido.
 * Campo: price en products (antes precio).
 * @param {number|string} price
 * @returns {boolean}
 */
export const isValidPrice = (price) => {
  const val = parseFloat(price)
  return !isNaN(val) && val >= 0
}

/**
 * Valida que una cantidad sea válida para facturación.
 * Campo: quantity en invoice_items (antes cantidad).
 * @param {number|string} quantity
 * @returns {boolean}
 */
export const isValidQuantity = (quantity) => {
  const val = parseFloat(quantity)
  return !isNaN(val) && val > 0
}

/**
 * Valida que una tasa de impuesto sea válida (entre 0 y 100).
 * Campo: tax_rate en products (antes tasa_itbis).
 * @param {number|string} taxRate
 * @returns {boolean}
 */
export const isValidTaxRate = (taxRate) => {
  const val = parseFloat(taxRate)
  return !isNaN(val) && val >= 0 && val <= 100
}

// ============================================================
// VALIDACIONES DE FORMULARIOS COMPLETOS
// ============================================================

/**
 * Valida el formulario de empresa.
 * Campos de companies: rnc, legal_name, tax_regime.
 * @param {object} data - Datos del formulario
 * @returns {{ valid: boolean, errors: object }}
 */
export const validateCompanyForm = (data) => {
  const errors = {}

  // rnc (igual en companies)
  if (!data.rnc) {
    errors.rnc = 'RNC is required'
  } else if (!isValidRNC(data.rnc)) {
    errors.rnc = 'Invalid RNC format (9 or 11 digits)'
  }

  // legal_name (antes razon_social)
  if (!data.legal_name || data.legal_name.trim().length < 3) {
    errors.legal_name = 'Legal name must have at least 3 characters'
  }

  // tax_regime (antes regimen_fiscal)
  if (!['Normal', 'Simplificado'].includes(data.tax_regime)) {
    errors.tax_regime = 'Invalid tax regime'
  }

  // email es opcional pero si se escribe debe ser válido
  if (data.email && !isValidEmail(data.email)) {
    errors.email = 'Invalid email format'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Valida el formulario de cliente.
 * Campos de customers: id_type, id_number, name, customer_type.
 * @param {object} data - Datos del formulario
 * @returns {{ valid: boolean, errors: object }}
 */
export const validateCustomerForm = (data) => {
  const errors = {}

  // id_type (antes tipo_identificacion)
  if (!['cedula', 'rnc', 'pasaporte', 'otro'].includes(data.id_type)) {
    errors.id_type = 'Invalid identification type'
  }

  // id_number (antes identificacion)
  const idValidation = validateIdNumber(data.id_number, data.id_type)
  if (!idValidation.valid) {
    errors.id_number = idValidation.message
  }

  // name (antes nombre)
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Name must have at least 2 characters'
  }

  // customer_type (antes tipo_cliente)
  if (data.customer_type && !['persona', 'empresa'].includes(data.customer_type)) {
    errors.customer_type = 'Invalid customer type'
  }

  if (data.email && !isValidEmail(data.email)) {
    errors.email = 'Invalid email format'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Valida el formulario de producto.
 * Campos de products: code, name, price, type, tax_rate.
 * @param {object} data - Datos del formulario
 * @returns {{ valid: boolean, errors: object }}
 */
export const validateProductForm = (data) => {
  const errors = {}

  // code (antes codigo)
  if (!data.code || data.code.trim().length === 0) {
    errors.code = 'Product code is required'
  }

  // name (antes nombre)
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Product name must have at least 2 characters'
  }

  // price (antes precio)
  if (!isValidPrice(data.price)) {
    errors.price = 'Invalid price (must be 0 or greater)'
  }

  // type (antes tipo)
  if (!['producto', 'servicio'].includes(data.type)) {
    errors.type = 'Invalid product type'
  }

  // tax_rate (antes tasa_itbis)
  if (data.tax_rate !== undefined && !isValidTaxRate(data.tax_rate)) {
    errors.tax_rate = 'Tax rate must be between 0 and 100'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  }
}

/**
 * Valida los ítems de una factura antes de enviar.
 * Campos de invoice_items: product_id, quantity.
 * @param {Array} items - Lista de ítems del modal
 * @returns {{ valid: boolean, errors: string[] }}
 */
export const validateInvoiceItems = (items) => {
  const errors = []

  if (!items || items.length === 0) {
    errors.push('Invoice must have at least one item')
    return { valid: false, errors }
  }

  items.forEach((item, index) => {
    // product_id (antes producto_id)
    if (!item.product_id) {
      errors.push(`Item ${index + 1}: product is required`)
    }

    // quantity (antes cantidad)
    if (!isValidQuantity(item.quantity)) {
      errors.push(`Item ${index + 1}: quantity must be greater than 0`)
    }

    // unit_price (antes precio_unitario)
    if (item.unit_price !== undefined && !isValidPrice(item.unit_price)) {
      errors.push(`Item ${index + 1}: invalid unit price`)
    }
  })

  return {
    valid: errors.length === 0,
    errors
  }
}

/**
 * Valida el formulario de pago.
 * Campos de payments: amount, payment_method, invoice_id.
 * @param {object} data - Datos del formulario de pago
 * @returns {{ valid: boolean, errors: object }}
 */
export const validatePaymentForm = (data) => {
  const errors = {}

  // invoice_id (antes factura_id)
  if (!data.invoice_id) {
    errors.invoice_id = 'Invoice is required'
  }

  // amount (antes monto)
  const amount = parseFloat(data.amount)
  if (isNaN(amount) || amount <= 0) {
    errors.amount = 'Payment amount must be greater than 0'
  }

  // payment_method (antes metodo_pago)
  const validMethods = ['efectivo', 'tarjeta', 'transferencia', 'cheque']
  if (!validMethods.includes(data.payment_method)) {
    errors.payment_method = 'Invalid payment method'
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors
  }
}