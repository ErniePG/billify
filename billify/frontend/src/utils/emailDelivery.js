import { sanitizeApiErrorMessage } from './apiErrors'

export const getInvoiceEmailErrorMessage = (errorMessage) => {
  const rawMessage = String(errorMessage || '').trim()

  if (!rawMessage) {
    return 'No se pudo enviar la factura por correo.'
  }

  if (/Customer does not have an email address/i.test(rawMessage)) {
    return 'El cliente no tiene un correo registrado. Agregalo en su ficha y vuelve a intentarlo.'
  }

  if (/Email service is not configured/i.test(rawMessage)) {
    return 'El envio por correo aun no esta listo en esta empresa. Pidele al administrador o al equipo tecnico que conecte la cuenta emisora.'
  }

  if (/SMTP authentication failed/i.test(rawMessage)) {
    if (/application-specific password required|app password/i.test(rawMessage)) {
      return 'Gmail rechazo el acceso. Verifica que la cuenta tenga la verificacion en dos pasos activa y que se este usando una contrasena de aplicacion vigente.'
    }

    return 'No se pudo autenticar la cuenta de correo. Revisa las credenciales de la cuenta emisora e intenta de nuevo.'
  }

  if (/Email delivery failed/i.test(rawMessage)) {
    return 'No se pudo conectar el servicio de correo. Revisa la conexion de la cuenta emisora e intenta nuevamente.'
  }

  if (/Email connection failed/i.test(rawMessage)) {
    return 'No se pudo abrir la conexion SMTP. Revisa el puerto configurado y si Windows, el antivirus o el firewall estan bloqueando la salida.'
  }

  return sanitizeApiErrorMessage(rawMessage)
}
