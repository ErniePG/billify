import { useEffect, useMemo, useState } from 'react'
import { Banknote, Calendar, FileText, Save, User, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { pagosApi } from '../../hooks/useApi'
import { getInvoiceEmailErrorMessage } from '../../utils/emailDelivery'
import { formatCurrency, formatDate, formatPaymentMethod, todayISO } from '../../utils/formatters'
import { formatMoneyInput } from '../../utils/inputFormatters'
import { validatePaymentForm } from '../../utils/validators'

const buildFormState = (invoice) => ({
  invoice_id: invoice ? String(invoice.id) : '',
  amount: invoice ? Number(invoice.pending_balance || 0).toFixed(2) : '',
  payment_method: 'efectivo',
  payment_reference: '',
  payment_date: todayISO(),
  notes: '',
})

export default function PaymentModal({
  companyId,
  currency = 'RD$',
  receivables,
  defaultInvoice,
  onClose,
  onSuccess,
}) {
  const availableReceivables = useMemo(
    () =>
      receivables.filter(
        (invoice) => Number(invoice.pending_balance || 0) > 0
      ),
    [receivables]
  )

  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState(buildFormState(defaultInvoice || availableReceivables[0]))

  const defaultInvoiceId = defaultInvoice ? String(defaultInvoice.id) : ''
  const firstReceivableId = availableReceivables[0] ? String(availableReceivables[0].id) : ''

  useEffect(() => {
    const initialInvoice = defaultInvoice || availableReceivables[0] || null
    setFormData(buildFormState(initialInvoice))
  }, [defaultInvoiceId, firstReceivableId])

  const selectedReceivable = availableReceivables.find(
    (invoice) => String(invoice.id) === formData.invoice_id
  )
  const selectedCurrency =
    selectedReceivable?.currency ||
    selectedReceivable?.invoice_currency ||
    currency
  const summaryCurrency =
    selectedReceivable?.base_currency ||
    selectedReceivable?.invoice_base_currency ||
    selectedCurrency

  const handleChange = (event) => {
    const { name, value } = event.target

    if (name === 'invoice_id') {
      const invoice = availableReceivables.find((item) => String(item.id) === value)
      setFormData((prev) => ({
        ...prev,
        invoice_id: value,
        amount: invoice ? Number(invoice.pending_balance || 0).toFixed(2) : '',
      }))
      return
    }

    if (name === 'amount') {
      setFormData((prev) => ({ ...prev, amount: formatMoneyInput(value) }))
      return
    }

    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (!selectedReceivable) {
      toast.error('Selecciona una factura pendiente')
      return
    }

    const validation = validatePaymentForm({
      invoice_id: Number(formData.invoice_id),
      amount: formData.amount,
      payment_method: formData.payment_method,
    })

    if (!validation.valid) {
      toast.error(Object.values(validation.errors)[0])
      return
    }

    const amount = Number(formData.amount)
    const pendingBalance = Number(selectedReceivable.pending_balance || 0)

    if (amount > pendingBalance) {
      toast.error('El monto no puede exceder el balance pendiente')
      return
    }

    setLoading(true)
    try {
      const result = await pagosApi.create({
        company_id: companyId,
        invoice_id: selectedReceivable.id,
        customer_id: selectedReceivable.customer_id,
        amount,
        payment_method: formData.payment_method,
        payment_reference: formData.payment_reference.trim() || null,
        payment_date: formData.payment_date,
        notes: formData.notes.trim() || null,
      })

      if (!result.success) throw new Error(result.error || 'Error al registrar pago')

      toast.success('Pago registrado correctamente')
      const emailDelivery = result.data?.email_delivery
      if (emailDelivery?.attempted && emailDelivery?.sent) {
        toast.success('Recibo enviado al correo del cliente')
      } else if (emailDelivery?.attempted && emailDelivery?.error) {
        toast.error(`Pago registrado, pero el recibo no se pudo enviar: ${getInvoiceEmailErrorMessage(emailDelivery.error)}`)
      }
      onSuccess()
    } catch (error) {
      console.error('Error creating payment:', error)
      toast.error(error.message || 'Error al registrar pago')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6 text-dark-DEFAULT">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Registrar Pago</h2>
              <p className="mt-1 text-sm font-medium">Aplica un pago a una factura con balance pendiente</p>
            </div>
            <button onClick={onClose} className="rounded-lg p-2 transition hover:bg-black/10">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto p-6"
          style={{ maxHeight: 'calc(90vh - 120px)' }}
        >
          {availableReceivables.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-secondary-300 bg-secondary-100 p-10 text-center">
              <Banknote className="mx-auto mb-4 h-12 w-12 text-dark-light opacity-60" />
              <p className="text-lg font-semibold text-dark-DEFAULT">No hay facturas pendientes para cobrar</p>
              <p className="mt-2 text-sm text-dark-light">
                Cuando exista una factura con balance pendiente, aparecera aqui para registrar pagos.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">
                  Factura pendiente
                </label>
                <select
                  name="invoice_id"
                  value={formData.invoice_id}
                  onChange={handleChange}
                  className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                  required
                >
                  {availableReceivables.map((invoice) => (
                    <option key={invoice.id} value={invoice.id}>
                      {invoice.invoice_number} - {invoice.customers?.name} - {formatCurrency(
                        invoice.pending_balance,
                        invoice.currency || invoice.invoice_currency || currency
                      )}
                    </option>
                  ))}
                </select>
              </div>

              {selectedReceivable && (
                <div className="grid gap-4 rounded-2xl border-2 border-primary-500/20 bg-primary-50 p-5 md:grid-cols-2">
                  <div className="space-y-3">
                    <div className="flex items-center text-sm text-dark-light">
                      <FileText className="mr-2 h-4 w-4 text-primary-500" />
                      <span className="font-semibold text-dark-DEFAULT">{selectedReceivable.invoice_number}</span>
                    </div>
                    <div className="flex items-center text-sm text-dark-light">
                      <User className="mr-2 h-4 w-4 text-primary-500" />
                      <span>{selectedReceivable.customers?.name || 'Cliente no disponible'}</span>
                    </div>
                    <div className="flex items-center text-sm text-dark-light">
                      <Calendar className="mr-2 h-4 w-4 text-primary-500" />
                      <span>Vence: {formatDate(selectedReceivable.due_date || selectedReceivable.issue_date)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white p-3 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Total</p>
                      <p className="mt-1 text-lg font-bold text-dark-DEFAULT">
                        {formatCurrency(selectedReceivable.total, selectedCurrency)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-white p-3 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Pagado</p>
                      <p className="mt-1 text-lg font-bold text-green-600">
                        {formatCurrency(selectedReceivable.total_paid, selectedCurrency)}
                      </p>
                    </div>
                    <div className="col-span-2 rounded-xl bg-white p-3 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-wide text-dark-light">Balance pendiente</p>
                      <p className="mt-1 text-2xl font-bold text-yellow-600">
                        {formatCurrency(selectedReceivable.pending_balance, selectedCurrency)}
                      </p>
                      {selectedReceivable.pending_balance_base != null && selectedCurrency !== summaryCurrency ? (
                        <p className="mt-1 text-xs font-medium text-dark-light">
                          Equivale a {formatCurrency(selectedReceivable.pending_balance_base, summaryCurrency)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">
                    Monto a aplicar
                  </label>
                  <input
                    type="text"
                    name="amount"
                    value={formData.amount}
                    onChange={handleChange}
                    inputMode="decimal"
                    className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                    required
                  />
                  {selectedReceivable ? (
                    <p className="mt-2 text-xs text-dark-light">
                      Este pago se registrara en {selectedCurrency}.
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">
                    Metodo de pago
                  </label>
                  <select
                    name="payment_method"
                    value={formData.payment_method}
                    onChange={handleChange}
                    className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                  >
                    {['efectivo', 'tarjeta', 'transferencia', 'cheque'].map((method) => (
                      <option key={method} value={method}>
                        {formatPaymentMethod(method)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">
                    Fecha del pago
                  </label>
                  <input
                    type="date"
                    name="payment_date"
                    value={formData.payment_date}
                    onChange={handleChange}
                    className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">
                    Referencia
                  </label>
                  <input
                    type="text"
                    name="payment_reference"
                    value={formData.payment_reference}
                    onChange={handleChange}
                    placeholder="Numero de transaccion o cheque"
                    className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">
                  Notas
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows={3}
                  placeholder="Notas internas del pago"
                  className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="mt-6 flex justify-end space-x-4 border-t-2 border-secondary-200 pt-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border-2 border-secondary-300 px-6 py-2 font-semibold text-dark-light transition hover:bg-secondary-100"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || availableReceivables.length === 0}
              className="flex items-center space-x-2 rounded-lg bg-primary-500 px-6 py-2 font-semibold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-5 w-5" />
              <span>{loading ? 'Guardando...' : 'Registrar pago'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
