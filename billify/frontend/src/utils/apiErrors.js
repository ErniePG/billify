const MAX_MONEY_DISPLAY = '9,999,999,999.99'

export const sanitizeApiErrorMessage = (errorMessage) => {
  const rawMessage = String(errorMessage || '').trim()

  if (!rawMessage) return rawMessage

  if (
    /numeric field overflow/i.test(rawMessage) ||
    /code['"]?\s*:\s*['"]?22003/i.test(rawMessage) ||
    /precision\s*12,\s*scale\s*2/i.test(rawMessage) ||
    /less than 10\^10/i.test(rawMessage)
  ) {
    return `El monto es demasiado alto para guardarse. Usa un valor menor a ${MAX_MONEY_DISPLAY}.`
  }

  if (/A product with this code already exists/i.test(rawMessage)) {
    return 'Ya existe un producto con ese codigo en la sucursal seleccionada.'
  }

  if (/Product not found/i.test(rawMessage)) {
    return 'No se encontro el producto solicitado.'
  }

  if (/Required field:\s*price/i.test(rawMessage)) {
    return 'Completa el precio del producto antes de guardarlo.'
  }

  if (/backend\/\.env/i.test(rawMessage) || /\b(?:MAIL|STRIPE)_[A-Z0-9_]+\b/.test(rawMessage)) {
    return 'Hay una configuracion tecnica pendiente. Pidele al administrador o al equipo tecnico que complete la conexion del servicio.'
  }

  return rawMessage
}
