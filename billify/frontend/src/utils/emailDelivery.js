export const getInvoiceEmailErrorMessage = (errorMessage) => {
  const rawMessage = String(errorMessage || '').trim()

  if (!rawMessage) {
    return 'No se pudo enviar la factura por correo.'
  }

  if (/Customer does not have an email address/i.test(rawMessage)) {
    return 'El cliente no tiene un correo registrado. Agregalo en su ficha y vuelve a intentarlo.'
  }

  if (/Email service is not configured/i.test(rawMessage)) {
    const missingMatch = rawMessage.match(/Missing:\s*([^.]+)/i)
    const missingText = missingMatch?.[1]
      ? ` Faltan estas variables en backend/.env: ${missingMatch[1]}.`
      : ''

    return `El envio por correo aun no esta configurado.${missingText} La factura se envia al correo del cliente, pero primero debes conectar la cuenta emisora SMTP.`
  }

  if (/SMTP authentication failed/i.test(rawMessage)) {
    if (/application-specific password required|app password/i.test(rawMessage)) {
      return 'Gmail rechazo el acceso. Verifica que la cuenta tenga la verificacion en dos pasos activa y usa un App Password nuevo en MAIL_PASSWORD.'
    }

    return 'No se pudo autenticar la cuenta de correo. Verifica que Gmail tenga verificacion en dos pasos y que MAIL_PASSWORD sea un App Password valido.'
  }

  if (/Email delivery failed/i.test(rawMessage)) {
    return 'No se pudo conectar el servicio de correo. Revisa MAIL_SERVER, MAIL_PORT y la cuenta emisora en backend/.env.'
  }

  if (/Email connection failed/i.test(rawMessage)) {
    return 'No se pudo abrir la conexion SMTP. Revisa el puerto configurado y si Windows, el antivirus o el firewall estan bloqueando la salida.'
  }

  return rawMessage
}
