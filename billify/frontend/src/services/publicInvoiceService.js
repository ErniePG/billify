const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

const parseJson = async (response) => {
  const data = await response.json()
  if (!response.ok || !data.success) {
    throw new Error(data.error || 'No se pudo completar la operacion')
  }
  return data.data
}

export const getPublicInvoiceVerification = async (invoiceId, verificationCode) => {
  const response = await fetch(
    `${API_URL}/public/invoices/${invoiceId}/verify/${verificationCode}`,
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )

  return parseJson(response)
}

export const createPublicInvoiceCheckoutSession = async (invoiceId, verificationCode) => {
  const response = await fetch(
    `${API_URL}/public/invoices/${invoiceId}/pay/${verificationCode}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )

  return parseJson(response)
}

export const getPublicInvoiceCheckoutStatus = async (invoiceId, verificationCode, sessionId) => {
  const response = await fetch(
    `${API_URL}/public/invoices/${invoiceId}/pay/${verificationCode}/status?session_id=${encodeURIComponent(sessionId)}`,
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  )

  return parseJson(response)
}
