import { useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { 
  X, Save, Plus, Trash2, Search, Mail, ArrowDownRight, ArrowUpRight, History,
  User, Building2, Calendar, FileText,
  Package, Percent, Calculator
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { facturasApi } from '../../hooks/useApi'
import {
  invalidateInvoiceWorkspace,
  useInvoiceCatalogsQuery,
  workspaceQueryKeys,
} from '../../hooks/useWorkspaceQueries'
import { getInvoiceEmailErrorMessage } from '../../utils/emailDelivery'
import FieldLabel from '../ui/FieldLabel'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { calcDueDate, formatCurrency, todayISO } from '../../utils/formatters'
import {
  buildInvoiceTermsText,
  describeOverduePolicy,
  describePaymentCondition,
  getDaysBetweenDates,
  getPaymentTermPresetValue,
  INVOICE_OVERDUE_POLICIES,
  normalizeOverduePolicy,
  normalizePaymentTermsDays,
  OVERDUE_POLICY_OPTIONS,
  PAYMENT_TERM_PRESET_OPTIONS,
} from '../../utils/invoiceTerms'
import { normalizeItbisRate } from '../../utils/taxOptions'

const EMPTY_CLIENTES = []
const EMPTY_PRODUCTOS = []
const EMPTY_SUCURSALES = []
const ADJUSTMENT_REASON_OPTIONS = {
  credito: [
    { value: 'Devolución parcial', label: 'Devolución parcial' },
    { value: 'Descuento aplicado', label: 'Descuento aplicado' },
    { value: 'Corrección de facturación', label: 'Corrección de facturación' },
    { value: 'Bonificación comercial', label: 'Bonificación comercial' },
  ],
  debito: [
    { value: 'Cargo extra', label: 'Cargo extra' },
    { value: 'Interés por mora', label: 'Interés por mora' },
    { value: 'Corrección de facturación', label: 'Corrección de facturación' },
    { value: 'Diferencia de precio', label: 'Diferencia de precio' },
  ],
}
const buildCreditNoteForm = () => ({
  note_type: 'credito',
  amount: '',
  reason: 'Devolución parcial',
  description: '',
})

const buildInvoiceForm = (companySettings = {}) => {
  const issueDate = todayISO()
  const paymentTermsDays = normalizePaymentTermsDays(companySettings.payment_terms_days, 0)
  const overduePolicy = normalizeOverduePolicy(
    companySettings.default_overdue_policy,
    INVOICE_OVERDUE_POLICIES.MARK_OVERDUE
  )

  return {
    branch_id: '',
    customer_id: '',
    issue_date: issueDate,
    due_date: calcDueDate(issueDate, paymentTermsDays),
    payment_terms_days: paymentTermsDays,
    overdue_policy: overduePolicy,
    currency: companySettings.currency || 'RD$',
    retention_rate: Number(companySettings.default_retention_rate || 0),
    terms_additional: '',
    items: [],
    discount_percent: 0,
    notes: companySettings.default_invoice_notes || '',
  }
}

const convertPriceFromBase = (amount, invoiceCurrency, companySettings) => {
  const baseCurrency = companySettings.currency || 'RD$'
  if (invoiceCurrency === baseCurrency) return Number(amount || 0)

  const rate = Number(companySettings.exchange_rates?.[invoiceCurrency] || 1)
  if (!Number.isFinite(rate) || rate <= 0) return Number(amount || 0)

  return Number(amount || 0) / rate
}

const parseQuantityValue = (value) => Number(String(value ?? '').replace(',', '.'))

const getQuantityValidationMessage = (producto, quantity) => {
  const qty = parseQuantityValue(quantity)

  if (!Number.isFinite(qty) || qty <= 0) {
    return 'La cantidad debe ser mayor a 0'
  }

  if (producto?.track_stock && !Number.isInteger(qty)) {
    return `${producto.name} controla inventario; usa cantidades enteras.`
  }

  return ''
}

const getQuantityInputStep = (producto) => (producto?.track_stock ? '1' : '0.01')
const getQuantityInputMin = (producto) => (producto?.track_stock ? '1' : '0.01')

const getStockWarningMessage = (producto, quantity, previousQuantity = 0) => {
  if (!producto?.track_stock) return ''

  const available = Number(producto.stock || 0)
  const minStock = Number(producto.min_stock || 0)
  const requested = Number(quantity || 0)
  const previousRequested = Number(previousQuantity || 0)
  const previousRemaining = available - previousRequested
  const remaining = available - requested

  if (remaining <= 0) {
    return `${producto.name} quedara agotado con esta factura.`
  }

  if (minStock > 0 && previousRemaining > minStock && remaining < minStock) {
    return `${producto.name} quedara por debajo del minimo: ${remaining} disponible, minimo ${minStock}.`
  }

  return ''
}

export default function FacturaModal({ factura, empresaId, modo = 'crear', onClose, onSuccess }) {
  const queryClient = useQueryClient()
  const { can } = useCompanyScope()
  const [loading, setLoading] = useState(false)
  const [viewFactura, setViewFactura] = useState(factura || null)
  const [creditNoteLoading, setCreditNoteLoading] = useState(false)
  const [creditNoteForm, setCreditNoteForm] = useState(buildCreditNoteForm())
  const { companySettings } = useCompanySettings(empresaId, { enabled: Boolean(empresaId) })
  const companyCurrency = companySettings.currency || 'RD$'
  const defaultTaxRate = normalizeItbisRate(companySettings.tax_rate || 18)
  const {
    data: invoiceCatalogs,
    isLoading: loadingData,
    error: catalogsError,
  } = useInvoiceCatalogsQuery(empresaId, { enabled: Boolean(empresaId) && modo === 'crear' })
  const clientes = invoiceCatalogs?.customers ?? EMPTY_CLIENTES
  const productos = invoiceCatalogs?.products ?? EMPTY_PRODUCTOS
  const sucursales = invoiceCatalogs?.branches ?? EMPTY_SUCURSALES
  const currentFactura = modo === 'ver' ? (viewFactura || factura) : factura
  const canManageCreditNotes = can('manage_credit_notes')
  const canSendInvoiceEmail = can('view_invoices')
  const currentPaymentTermsDays = normalizePaymentTermsDays(
    currentFactura?.payment_terms_days,
    currentFactura ? getDaysBetweenDates(currentFactura.issue_date, currentFactura.due_date) : 0
  )
  const currentOverduePolicy = normalizeOverduePolicy(
    currentFactura?.overdue_policy,
    INVOICE_OVERDUE_POLICIES.MARK_OVERDUE
  )

  // FormData con los nuevos nombres de columna
  const [formData, setFormData] = useState(() => buildInvoiceForm(companySettings))
  const [sendingEmail, setSendingEmail] = useState(false)
  const currency = currentFactura?.currency || formData.currency || companyCurrency

  // Item temporal para agregar
  const [itemTemp, setItemTemp] = useState({ product_id: '', quantity: 1, discount_percent: 0 })
  const [searchProducto, setSearchProducto] = useState('')
  const [showProductoSearch, setShowProductoSearch] = useState(false)
  const selectedCustomer = useMemo(
    () => clientes.find((customer) => String(customer.id) === String(formData.customer_id)) || null,
    [clientes, formData.customer_id]
  )
  const customerTaxExempt = Boolean(
    companySettings.allow_tax_exempt_customers && selectedCustomer && selectedCustomer.has_tax === false
  )
  const supportedCurrencies = useMemo(
    () =>
      (companySettings.supported_currencies || [companyCurrency]).map((item) => ({
        value: item,
        label: item,
      })),
    [companyCurrency, companySettings.supported_currencies]
  )

  useEffect(() => {
    if (modo !== 'ver' || !factura) return

    setViewFactura(factura)
    setCreditNoteForm(buildCreditNoteForm())

    setFormData({
      branch_id: factura.branch_id,
      customer_id: factura.customer_id,
      issue_date: factura.issue_date,
      due_date: factura.due_date || '',
      payment_terms_days: normalizePaymentTermsDays(factura.payment_terms_days, getDaysBetweenDates(factura.issue_date, factura.due_date)),
      overdue_policy: normalizeOverduePolicy(factura.overdue_policy, INVOICE_OVERDUE_POLICIES.MARK_OVERDUE),
      currency: factura.currency || companyCurrency,
      retention_rate: Number(factura.retention_rate || 0),
      terms_additional: '',
      items: factura.items || [],
      discount_percent: factura.discount_percent || 0,
      notes: factura.notes || '',
    })
  }, [companyCurrency, factura, modo])

  useEffect(() => {
    if (!catalogsError) return

    console.error('Error cargando catálogos de factura:', catalogsError)
    toast.error(catalogsError.message || 'Error al cargar datos necesarios')
  }, [catalogsError])

  useEffect(() => {
    if (modo !== 'crear') return

    setFormData((current) => ({
      ...current,
      payment_terms_days:
        current.payment_terms_days ?? normalizePaymentTermsDays(companySettings.payment_terms_days, 0),
      overdue_policy: current.overdue_policy || normalizeOverduePolicy(companySettings.default_overdue_policy),
      currency: current.currency || companyCurrency,
      retention_rate:
        current.retention_rate ?? Number(companySettings.default_retention_rate || 0),
      due_date:
        current.due_date ||
        calcDueDate(
          current.issue_date,
          normalizePaymentTermsDays(current.payment_terms_days ?? companySettings.payment_terms_days, 0)
        ),
      notes: current.notes || companySettings.default_invoice_notes || '',
    }))
  }, [
    companyCurrency,
    companySettings.default_invoice_notes,
    companySettings.default_overdue_policy,
    companySettings.default_retention_rate,
    companySettings.payment_terms_days,
    modo,
  ])

  useEffect(() => {
    if (modo !== 'crear' || !sucursales.length) return

    setFormData((prev) => {
      if (prev.branch_id) return prev

      const principal = sucursales.find((sucursal) => sucursal.is_main)
      return {
        ...prev,
        branch_id: String((principal || sucursales[0]).id),
      }
    })
  }, [modo, sucursales])

  const handleChange = (e) => {
    const { name, value } = e.target

    if (
      name === 'branch_id' &&
      modo === 'crear' &&
      formData.items.length > 0 &&
      String(formData.branch_id || '') !== String(value || '')
    ) {
      toast.error('Vacia los items actuales antes de cambiar de sucursal')
      return
    }

    if (name === 'branch_id' && modo === 'crear') {
      setItemTemp({ product_id: '', quantity: 1, discount_percent: 0 })
      setSearchProducto('')
      setShowProductoSearch(false)
    }

    setFormData((prev) => {
      const nextForm = { ...prev, [name]: value }

      if (name === 'customer_id' && modo === 'crear') {
        const customer = clientes.find((item) => String(item.id) === String(value))
        if (customer) {
          const nextTaxExempt = Boolean(
            companySettings.allow_tax_exempt_customers && customer.has_tax === false
          )
          const preferredCurrency = (companySettings.supported_currencies || []).includes(customer.preferred_currency)
            ? customer.preferred_currency
            : null
          nextForm.currency = preferredCurrency || prev.currency || companyCurrency
          nextForm.retention_rate = Number(
            customer.retention_rate ?? companySettings.default_retention_rate ?? 0
          )
          const customerPaymentDays = normalizePaymentTermsDays(
            customer.credit_days,
            companySettings.payment_terms_days ?? prev.payment_terms_days
          )
          nextForm.payment_terms_days = customerPaymentDays
          nextForm.due_date = calcDueDate(prev.issue_date, customerPaymentDays)
          nextForm.items = (prev.items || []).map((item) => {
            const subtotal = parseFloat(item.subtotal || 0)
            const taxAmount = item.has_tax && !nextTaxExempt
              ? subtotal * (parseFloat(item.tax_rate || defaultTaxRate) / 100)
              : 0
            return {
              ...item,
              is_tax_exempt: nextTaxExempt,
              tax_amount: taxAmount,
              total: subtotal + taxAmount,
            }
          })
        }
      }

      if (name === 'payment_terms_days') {
        const nextPaymentTermsDays = normalizePaymentTermsDays(value, prev.payment_terms_days)
        nextForm.payment_terms_days = nextPaymentTermsDays
        nextForm.due_date = calcDueDate(prev.issue_date, nextPaymentTermsDays)
      }

      if (name === 'overdue_policy') {
        nextForm.overdue_policy = normalizeOverduePolicy(value)
      }

      if (name === 'issue_date' && modo === 'crear') {
        nextForm.due_date = calcDueDate(value, prev.payment_terms_days)
      }

      if (name === 'due_date' && modo === 'crear') {
        nextForm.payment_terms_days = getDaysBetweenDates(prev.issue_date, value)
      }

      return nextForm
    })
  }

  const generatedTerms = useMemo(
    () => buildInvoiceTermsText({
      paymentTermsDays: formData.payment_terms_days,
      overduePolicy: formData.overdue_policy,
      extraTerms: formData.terms_additional,
    }),
    [formData.overdue_policy, formData.payment_terms_days, formData.terms_additional]
  )
  const paymentTermPreset = getPaymentTermPresetValue(formData.payment_terms_days)
  const selectedBranchId = String(formData.branch_id || '')
  const productosSucursal = useMemo(
    () =>
      selectedBranchId
        ? productos.filter((producto) => String(producto.branch_id || '') === selectedBranchId)
        : EMPTY_PRODUCTOS,
    [productos, selectedBranchId]
  )

  const handleItemTempChange = (e) => {
    const { name, value } = e.target
    setItemTemp(prev => ({ ...prev, [name]: value }))
  }

  const handleSearchProductoChange = (value) => {
    setSearchProducto(value)
    setShowProductoSearch(true)
    setItemTemp(prev => ({ ...prev, product_id: '' }))
  }

  const seleccionarProducto = (producto) => {
    setItemTemp(prev => ({ ...prev, product_id: producto.id }))
    // name en lugar de nombre
    setSearchProducto(producto.name)
    setShowProductoSearch(false)
  }

  const agregarItem = () => {
    if (!itemTemp.product_id) { toast.error('Selecciona un producto'); return }

    const producto = productosSucursal.find(p => p.id === parseInt(itemTemp.product_id))
    if (!producto) { toast.error('Producto no encontrado'); return }

    const qty = parseQuantityValue(itemTemp.quantity)
    const quantityError = getQuantityValidationMessage(producto, qty)
    if (quantityError) { toast.error(quantityError); return }

    // track_stock en lugar de controla_stock
    if (producto.track_stock && producto.stock < qty) {
      toast.error(`Stock insuficiente. Disponible: ${producto.stock}`); return
    }

    // Verificar si ya existe
    if (formData.items.find(item => item.product_id === producto.id)) {
      toast.error('Este producto ya está en la factura'); return
    }

    // Calcular totales — price en lugar de precio, has_tax/tax_rate en lugar de itbis/tasa_itbis
    const unitPrice = convertPriceFromBase(producto.price, formData.currency, companySettings)
    const discPct = parseFloat(itemTemp.discount_percent || 0)

    const grossSubtotal = qty * unitPrice
    const discountAmount = grossSubtotal * (discPct / 100)
    const subtotal = grossSubtotal - discountAmount

    let taxAmount = 0
    const isTaxExempt = customerTaxExempt
    if (producto.has_tax && !isTaxExempt) {
      const taxRate = normalizeItbisRate(producto.tax_rate || defaultTaxRate, defaultTaxRate)
      taxAmount = subtotal * (taxRate / 100)
    }
    const total = subtotal + taxAmount

    // Guardar con los nuevos nombres para enviar al backend
    const nuevoItem = {
      product_id: producto.id,
      product_code: producto.code,      // code en lugar de codigo
      product_name: producto.name,      // name en lugar de nombre
      quantity: qty,
      unit_price: unitPrice,
      discount_percent: discPct,
      discount_amount: discountAmount,
      has_tax: producto.has_tax,
      is_tax_exempt: isTaxExempt,
      tax_rate: normalizeItbisRate(producto.tax_rate || defaultTaxRate, defaultTaxRate),
      tax_amount: taxAmount,
      subtotal: subtotal,
      total: total,
      track_stock: producto.track_stock,
      stock: producto.stock,
      min_stock: producto.min_stock,
    }

    setFormData(prev => ({ ...prev, items: [...prev.items, nuevoItem] }))
    setItemTemp({ product_id: '', quantity: 1, discount_percent: 0 })
    setSearchProducto('')
    const stockWarning = getStockWarningMessage(producto, qty)
    if (stockWarning) toast(stockWarning)
    toast.success('Producto agregado')
  }

  const eliminarItem = (index) => {
    setFormData(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }))
  }

  const actualizarCantidadItem = (index, nuevaCantidad) => {
    const items = [...formData.items]
    const item = items[index]
    const product = productosSucursal.find((producto) => producto.id === item.product_id) || item

    const qty = parseQuantityValue(nuevaCantidad)
    const quantityError = getQuantityValidationMessage(product, qty)
    if (quantityError) {
      toast.error(quantityError)
      return
    }

    if (product.track_stock && Number(product.stock || 0) < qty) {
      toast.error(`Stock insuficiente. Disponible: ${product.stock}`)
      return
    }

    const gross = qty * parseFloat(item.unit_price)
    const discountAmount = gross * (parseFloat(item.discount_percent || 0) / 100)
    const subtotal = gross - discountAmount
    const taxAmount = item.has_tax && !item.is_tax_exempt
      ? subtotal * (parseFloat(item.tax_rate || defaultTaxRate) / 100)
      : 0
    const total = subtotal + taxAmount

    items[index] = { ...item, quantity: qty, discount_amount: discountAmount, subtotal, tax_amount: taxAmount, total }
    setFormData(prev => ({ ...prev, items }))
    const stockWarning = getStockWarningMessage(product, qty, item.quantity)
    if (stockWarning) toast(stockWarning)
  }

  const calcularTotales = () => {
    const subtotal = formData.items.reduce((sum, item) => sum + parseFloat(item.subtotal || 0), 0)
    const taxableSubtotal = formData.items.reduce(
      (sum, item) => sum + (item.is_tax_exempt ? 0 : parseFloat(item.subtotal || 0)),
      0
    )
    const exemptSubtotal = formData.items.reduce(
      (sum, item) => sum + (item.is_tax_exempt ? parseFloat(item.subtotal || 0) : 0),
      0
    )
    const taxTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.tax_amount || 0), 0)
    const discPct = parseFloat(formData.discount_percent || 0)
    const discountMonto = subtotal * (discPct / 100)
    const grossTotal = subtotal + taxTotal - discountMonto
    const retentionAmount = taxableSubtotal * (parseFloat(formData.retention_rate || 0) / 100)
    const total = grossTotal - retentionAmount

    return {
      subtotal: subtotal.toFixed(2),
      taxableSubtotal: taxableSubtotal.toFixed(2),
      exemptSubtotal: exemptSubtotal.toFixed(2),
      tax: taxTotal.toFixed(2),
      discount: discountMonto.toFixed(2),
      grossTotal: grossTotal.toFixed(2),
      retention: retentionAmount.toFixed(2),
      total: total.toFixed(2)
    }
  }

  const totales = calcularTotales()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.customer_id) { toast.error('Selecciona un cliente'); return }
    if (!formData.branch_id) { toast.error('Selecciona una sucursal'); return }
    if (formData.items.length === 0) { toast.error('Agrega al menos un producto'); return }

    setLoading(true)
    try {
      const payload = {
        company_id: empresaId,
        branch_id: parseInt(formData.branch_id),
        customer_id: parseInt(formData.customer_id),
        issue_date: formData.issue_date,
        due_date: formData.due_date || null,
        payment_terms_days: normalizePaymentTermsDays(formData.payment_terms_days, 0),
        overdue_policy: normalizeOverduePolicy(formData.overdue_policy),
        currency: formData.currency,
        retention_rate: parseFloat(formData.retention_rate || 0),
        terms_additional: formData.terms_additional,
        items: formData.items.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          discount_percent: item.discount_percent || 0
        })),
        discount_percent: parseFloat(formData.discount_percent || 0),
        notes: formData.notes,
        terms: generatedTerms
      }

      const precheck = await facturasApi.precheck(payload)
      if (!precheck.success) {
        throw new Error(precheck.error || 'Error en la validacion previa de la factura')
      }

      const precheckWarnings = Array.isArray(precheck.data?.warnings) ? precheck.data.warnings : []
      if (precheckWarnings.length > 0) {
        const warningMessage = precheckWarnings
          .map((warning) => warning.message)
          .filter(Boolean)
          .join(' ')

        if (warningMessage) {
          toast(warningMessage)
        }
      }

      const createPayload = {
        ...payload,
        currency: precheck.data?.currency || payload.currency,
        retention_rate: precheck.data?.retention_rate ?? payload.retention_rate,
        due_date: precheck.data?.due_date || payload.due_date,
        payment_terms_days: precheck.data?.payment_terms_days ?? payload.payment_terms_days,
        overdue_policy: precheck.data?.overdue_policy || payload.overdue_policy,
        terms: precheck.data?.terms || payload.terms,
      }

      const result = await facturasApi.create(createPayload)
      if (!result.success) throw new Error(result.error || 'Error al crear factura')

      toast.success(`Factura ${result.data.invoice_number} creada exitosamente`)
      if (result.data?.email_delivery?.sent) {
        toast.success(`Factura enviada por correo a ${result.data.email_delivery.sent_to}`)
      } else if (result.data?.email_delivery?.mode === 'auto' && result.data?.email_delivery?.reason === 'customer_without_email') {
        toast.error('La factura se creo, pero el cliente no tiene un correo registrado')
      } else if (result.data?.email_delivery?.mode === 'auto' && result.data?.email_delivery?.reason === 'delivery_error') {
        toast.error(getInvoiceEmailErrorMessage(result.data?.email_delivery?.error))
      }
      onSuccess()
    } catch (error) {
      toast.error(getInvoiceEmailErrorMessage(error.message))
    } finally { setLoading(false) }
  }

  const handleSendInvoiceEmail = async () => {
    if (!currentFactura?.id) return

    setSendingEmail(true)
    try {
      const result = await facturasApi.sendEmail(currentFactura.id)
      if (!result.success) throw new Error(result.error || 'Error al enviar la factura')

      toast.success(`Factura enviada a ${result.data.sent_to}`)
    } catch (error) {
      toast.error(getInvoiceEmailErrorMessage(error.message))
    } finally {
      setSendingEmail(false)
    }
  }

  const handleCreditNoteChange = (e) => {
    const { name, value } = e.target
    setCreditNoteForm((prev) => ({
      ...prev,
      ...(name === 'note_type'
        ? {
            reason:
              value === 'debito'
                ? ADJUSTMENT_REASON_OPTIONS.debito[0].value
                : ADJUSTMENT_REASON_OPTIONS.credito[0].value,
          }
        : {}),
      [name]: value,
    }))
  }

  const handleCreateCreditNote = async (e) => {
    e.preventDefault()
    if (!currentFactura?.id) return

    const isCreditNote = creditNoteForm.note_type !== 'debito'
    const noteLabel = isCreditNote ? 'nota de credito' : 'nota de debito'

    if (!creditNoteForm.amount || Number(creditNoteForm.amount) <= 0) {
      toast.error(`Ingresa un monto valido para la ${noteLabel}`)
      return
    }

    if (isCreditNote && pendingBalance <= 0) {
      toast.error('Esta factura no tiene balance disponible para una nota de credito')
      return
    }

    if (!creditNoteForm.reason.trim()) {
      toast.error(`Indica el motivo de la ${noteLabel}`)
      return
    }

    setCreditNoteLoading(true)
    try {
      const payload = {
        amount: Number(creditNoteForm.amount),
        reason: creditNoteForm.reason.trim(),
        description: creditNoteForm.description.trim(),
      }
      const result = isCreditNote
        ? await facturasApi.createCreditNote(currentFactura.id, payload)
        : await facturasApi.createDebitNote(currentFactura.id, payload)

      if (!result.success) {
        throw new Error(result.error || `Error al emitir la ${noteLabel}`)
      }

      setViewFactura(result.data)
      queryClient.setQueryData(workspaceQueryKeys.invoices.detail(currentFactura.id), result.data)
      await invalidateInvoiceWorkspace(queryClient, empresaId)
      setCreditNoteForm(buildCreditNoteForm())
      toast.success(`${isCreditNote ? 'Nota de credito' : 'Nota de debito'} emitida correctamente`)
    } catch (error) {
      toast.error(error.message || `Error al emitir la ${noteLabel}`)
    } finally {
      setCreditNoteLoading(false)
    }
  }

  // Filtrar productos

  // Filtrar productos — name / code en lugar de nombre / codigo
  const productosDisponibles = useMemo(
    () =>
      productosSucursal.filter(
        (producto) => !formData.items.some((item) => item.product_id === producto.id)
      ),
    [formData.items, productosSucursal]
  )

  const productosFiltrados = useMemo(() => {
    const search = searchProducto.trim().toLowerCase()

    return productosDisponibles
      .filter((producto) => {
        if (!search) return true

        return (
          producto.name?.toLowerCase().includes(search) ||
          producto.code?.toLowerCase().includes(search)
        )
      })
      .slice(0, 8)
  }, [productosDisponibles, searchProducto])

  const productoSeleccionadoTemp = useMemo(
    () => productosSucursal.find((producto) => producto.id === Number(itemTemp.product_id)) || null,
    [itemTemp.product_id, productosSucursal]
  )

  const originalTotal = Number(currentFactura?.original_total ?? currentFactura?.total ?? 0)
  const creditNotesTotal = Number(currentFactura?.credit_notes_total ?? 0)
  const debitNotesTotal = Number(currentFactura?.debit_notes_total ?? 0)
  const netTotal = Number(currentFactura?.net_total ?? currentFactura?.total ?? 0)
  const totalPaid = Number(currentFactura?.total_paid ?? 0)
  const pendingBalance = Number(currentFactura?.pending_balance ?? Math.max(netTotal - totalPaid, 0))
  const adjustmentNotes = currentFactura?.adjustment_notes || currentFactura?.credit_notes || []
  const isCreditAdjustment = creditNoteForm.note_type !== 'debito'
  const adjustmentReasonOptions = isCreditAdjustment
    ? ADJUSTMENT_REASON_OPTIONS.credito
    : ADJUSTMENT_REASON_OPTIONS.debito
  const adjustmentFormSubmitLabel = isCreditAdjustment ? 'Emitir nota de credito' : 'Emitir nota de debito'
  const canManageAdjustmentNotes =
    modo === 'ver' &&
    canManageCreditNotes &&
    currentFactura &&
    !['voided', 'anulada'].includes(currentFactura.status)

  if (!empresaId && modo === 'crear') return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[95vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-500 to-secondary-500 p-6 text-dark-DEFAULT">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold">
                {/* invoice_number en lugar de numero_factura */}
                {modo === 'ver' ? `Factura ${currentFactura?.invoice_number}` : 'Nueva Factura'}
              </h2>
              {modo === 'ver' && currentFactura && (
                <p className="text-sm text-dark-DEFAULT/80 mt-1">
                  {/* customers.name / issue_date en lugar de clientes.nombre / fecha_emision */}
                  Cliente: {currentFactura.customers?.name} • Fecha: {new Date(currentFactura.issue_date).toLocaleDateString('es-DO')}
                </p>
              )}
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg transition">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Body */}
        <form
          onSubmit={modo === 'crear' ? handleSubmit : (event) => event.preventDefault()}
          className="overflow-y-auto"
          style={{ maxHeight: 'calc(95vh - 180px)' }}
        >
          <div className="p-6 space-y-6">
            {loadingData ? (
              <div className="flex justify-center items-center py-20">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
              </div>
            ) : (
              <>
                {/* Información básica */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* branch_id en lugar de sucursal_id */}
                  <div>
                    <FieldLabel help={FIELD_HELP.branch} className="block text-sm font-semibold text-dark-light mb-2">
                      <Building2 className="inline h-4 w-4 mr-1" />
                      Sucursal <span className="text-red-500">*</span>
                    </FieldLabel>
                    <select name="branch_id" value={formData.branch_id} onChange={handleChange}
                      disabled={modo === 'ver'} required
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100">
                      <option value="">Seleccionar...</option>
                      {sucursales.map(s => (
                        <option key={s.id} value={s.id}>
                          {/* name en lugar de nombre, is_main en lugar de is_principal */}
                          {s.name} {s.is_main && '?'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* customer_id en lugar de cliente_id */}
                  <div>
                    <FieldLabel help={FIELD_HELP.customerName} className="block text-sm font-semibold text-dark-light mb-2">
                      <User className="inline h-4 w-4 mr-1" />
                      Cliente <span className="text-red-500">*</span>
                    </FieldLabel>
                    <select name="customer_id" value={formData.customer_id} onChange={handleChange}
                      disabled={modo === 'ver'} required
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100">
                      <option value="">Seleccionar...</option>
                      {clientes.map(c => (
                        // name en lugar de nombre
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* issue_date en lugar de fecha_emision */}
                  <div>
                    <FieldLabel help={FIELD_HELP.issueDate} className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Fecha Emisión <span className="text-red-500">*</span>
                    </FieldLabel>
                    <input type="date" name="issue_date" value={formData.issue_date} onChange={handleChange}
                      disabled={modo === 'ver'} required
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel help={FIELD_HELP.currency} className="block text-sm font-semibold text-dark-light mb-2">
                      <Percent className="inline h-4 w-4 mr-1" />
                      Moneda de facturacion
                    </FieldLabel>
                    <select
                      name="currency"
                      value={formData.currency}
                      onChange={handleChange}
                      disabled={modo === 'ver'}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100"
                    >
                      {supportedCurrencies.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <FieldLabel help={FIELD_HELP.retentionRate} className="block text-sm font-semibold text-dark-light mb-2">
                      <Percent className="inline h-4 w-4 mr-1" />
                      Retencion (%)
                    </FieldLabel>
                    <input
                      type="number"
                      name="retention_rate"
                      value={formData.retention_rate}
                      onChange={handleChange}
                      disabled={modo === 'ver'}
                      min="0"
                      max="100"
                      step="0.01"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100"
                    />
                  </div>
                </div>

                {modo === 'crear' && selectedCustomer ? (
                  <div className="rounded-xl border border-primary-500/20 bg-primary-50 px-4 py-3">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Datos del cliente aplicados</p>
                    <div className="mt-3 grid gap-3 text-sm text-dark-light sm:grid-cols-2 lg:grid-cols-4">
                      <p>
                        <span className="font-bold text-dark-DEFAULT">Correo:</span>{' '}
                        {selectedCustomer.email || 'Sin correo'}
                      </p>
                      <p>
                        <span className="font-bold text-dark-DEFAULT">Moneda:</span>{' '}
                        {selectedCustomer.preferred_currency || companyCurrency}
                      </p>
                      <p>
                        <span className="font-bold text-dark-DEFAULT">Retencion:</span>{' '}
                        {Number(selectedCustomer.retention_rate || 0).toFixed(2)}%
                      </p>
                      <p>
                        <span className="font-bold text-dark-DEFAULT">Credito:</span>{' '}
                        {Number(selectedCustomer.credit_days || 0)} dias
                      </p>
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel help={FIELD_HELP.paymentCondition} className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Condicion de pago
                    </FieldLabel>
                    <select
                      value={paymentTermPreset}
                      onChange={(event) => {
                        if (event.target.value === 'custom') return
                        handleChange({
                          target: { name: 'payment_terms_days', value: event.target.value },
                        })
                      }}
                      disabled={modo === 'ver'}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100"
                    >
                      {PAYMENT_TERM_PRESET_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <FieldLabel help={FIELD_HELP.exactPaymentDays} className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Dias exactos de pago
                    </FieldLabel>
                    <input
                      type="number"
                      name="payment_terms_days"
                      value={formData.payment_terms_days}
                      onChange={handleChange}
                      disabled={modo === 'ver'}
                      min="0"
                      max="365"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <FieldLabel help={FIELD_HELP.dueDate} className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Fecha Vencimiento
                    </FieldLabel>
                    <input type="date" name="due_date" value={formData.due_date} onChange={handleChange}
                      disabled={modo === 'ver'}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
                  </div>

                  <div className="md:col-span-2">
                    <FieldLabel help={FIELD_HELP.overduePolicy} className="block text-sm font-semibold text-dark-light mb-2">
                      <FileText className="inline h-4 w-4 mr-1" />
                      Al vencerse la factura
                    </FieldLabel>
                    <select
                      name="overdue_policy"
                      value={formData.overdue_policy}
                      onChange={handleChange}
                      disabled={modo === 'ver'}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100"
                    >
                      {OVERDUE_POLICY_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    <p className="mt-2 text-xs text-dark-light">
                      {OVERDUE_POLICY_OPTIONS.find((option) => option.value === formData.overdue_policy)?.description}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* discount_percent en lugar de descuento_porcentaje */}
                  <div>
                    <FieldLabel help={FIELD_HELP.globalDiscount} className="block text-sm font-semibold text-dark-light mb-2">
                      <Percent className="inline h-4 w-4 mr-1" />
                      Descuento General (%)
                    </FieldLabel>
                    <input type="number" name="discount_percent" value={formData.discount_percent}
                      onChange={handleChange} disabled={modo === 'ver'} min="0" max="100" step="0.01"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
                  </div>

                  <div className="rounded-xl border border-primary-500/25 bg-primary-50 p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Resumen de terminos</p>
                    <p className="mt-3 text-sm leading-6 text-dark-DEFAULT">{generatedTerms}</p>
                  </div>
                </div>

                {/* Agregar productos (solo en modo crear) */}
                {modo === 'crear' && (
                  <div className="bg-secondary-100 rounded-xl p-4 border-2 border-secondary-300">
                    <h3 className="text-lg font-bold text-dark-DEFAULT mb-4 flex items-center">
                      <Plus className="h-5 w-5 mr-2" />Agregar Producto
                    </h3>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                      {/* product_id en lugar de producto_id */}
                      <div className="md:col-span-5 relative">
                        <FieldLabel help={FIELD_HELP.product} className="block text-sm font-semibold text-dark-light mb-2">
                          Producto <span className="text-red-500">*</span>
                        </FieldLabel>
                        <div className="relative">
                          <input type="text" value={searchProducto}
                            onChange={(e) => handleSearchProductoChange(e.target.value)}
                            onFocus={() => setShowProductoSearch(true)}
                            onBlur={() => setTimeout(() => setShowProductoSearch(false), 150)}
                            placeholder="Buscar producto..."
                            className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
                        </div>

                        {showProductoSearch && (
                          <div className="absolute z-10 w-full mt-1 bg-white border-2 border-secondary-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                            {productosFiltrados.length === 0 && (
                              <div className="px-4 py-3 text-sm text-dark-light">
                                {!formData.branch_id
                                  ? 'Selecciona una sucursal antes de buscar productos.'
                                  : productosDisponibles.length === 0
                                  ? 'Esta sucursal no tiene productos disponibles para agregar.'
                                  : 'No se encontraron productos con esa busqueda.'}
                              </div>
                            )}
                            {productosFiltrados.map(p => (
                              <button key={p.id} type="button" onClick={() => seleccionarProducto(p)}
                                className="w-full px-4 py-3 text-left hover:bg-secondary-100 border-b border-secondary-200 last:border-0">
                                {/* name / code / price en lugar de nombre / codigo / precio */}
                                <p className="font-semibold text-dark-DEFAULT">{p.name}</p>
                                <p className="text-sm text-dark-light">
                                  Código: {p.code} • Precio: {formatCurrency(p.price, currency)}
                                  {/* track_stock en lugar de controla_stock */}
                                  {p.track_stock && ` • Stock: ${p.stock}`}
                                </p>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* quantity en lugar de cantidad */}
                      <div className="md:col-span-3">
                        <FieldLabel help={FIELD_HELP.quantity} className="block text-sm font-semibold text-dark-light mb-2">
                          Cantidad <span className="text-red-500">*</span>
                        </FieldLabel>
                        <input type="number" name="quantity" value={itemTemp.quantity}
                          onChange={handleItemTempChange}
                          min={getQuantityInputMin(productoSeleccionadoTemp)}
                          step={getQuantityInputStep(productoSeleccionadoTemp)}
                          className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                      </div>

                      {/* discount_percent en lugar de descuento_porcentaje */}
                      <div className="md:col-span-2">
                        <FieldLabel help={FIELD_HELP.lineDiscount} className="block text-sm font-semibold text-dark-light mb-2">Desc. (%)</FieldLabel>
                        <input type="number" name="discount_percent" value={itemTemp.discount_percent}
                          onChange={handleItemTempChange} min="0" max="100" step="0.01"
                          className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                      </div>

                      <div className="md:col-span-2 flex items-end">
                        <button type="button" onClick={agregarItem}
                          className="w-full bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-4 rounded-lg transition flex items-center justify-center">
                          <Plus className="h-5 w-5 mr-1" />Agregar
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Tabla de items */}
                <div>
                  <h3 className="text-lg font-bold text-dark-DEFAULT mb-4 flex items-center">
                    <Package className="h-5 w-5 mr-2" />
                    Items de la Factura {formData.items.length > 0 && `(${formData.items.length})`}
                  </h3>

                  {formData.items.length === 0 ? (
                    <div className="text-center py-12 bg-secondary-100 rounded-lg border-2 border-dashed border-secondary-300">
                      <Package className="h-12 w-12 mx-auto mb-2 text-dark-light opacity-50" />
                      <p className="text-dark-light">No hay productos agregados</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-secondary-200">
                          <tr>
                            <th className="px-4 py-3 text-left text-sm font-bold text-dark-DEFAULT">Producto</th>
                            <th className="px-4 py-3 text-center text-sm font-bold text-dark-DEFAULT">Cantidad</th>
                            <th className="px-4 py-3 text-right text-sm font-bold text-dark-DEFAULT">P. Unit.</th>
                            <th className="px-4 py-3 text-center text-sm font-bold text-dark-DEFAULT">Desc.</th>
                            <th className="px-4 py-3 text-right text-sm font-bold text-dark-DEFAULT">Subtotal</th>
                            <th className="px-4 py-3 text-right text-sm font-bold text-dark-DEFAULT">ITBIS</th>
                            <th className="px-4 py-3 text-right text-sm font-bold text-dark-DEFAULT">Total</th>
                            {modo === 'crear' && <th className="px-4 py-3 text-center text-sm font-bold text-dark-DEFAULT">Acción</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-secondary-200">
                          {formData.items.map((item, index) => (
                            <tr key={index} className="hover:bg-secondary-50">
                              <td className="px-4 py-3">
                                {/* product_name / product_code en lugar de nombre_producto / codigo_producto */}
                                <p className="font-semibold text-dark-DEFAULT">{item.product_name}</p>
                                <p className="text-xs text-dark-light">Código: {item.product_code}</p>
                              </td>
                              <td className="px-4 py-3 text-center">
                                {modo === 'crear' ? (
                                  // quantity en lugar de cantidad
                                  <input type="number" value={item.quantity}
                                    onChange={(e) => actualizarCantidadItem(index, e.target.value)}
                                    min={getQuantityInputMin(item)}
                                    step={getQuantityInputStep(item)}
                                    className="w-20 px-2 py-1 border-2 border-secondary-300 rounded text-center focus:outline-none focus:border-primary-500" />
                                ) : (
                                  <span className="font-semibold">{parseFloat(item.quantity).toFixed(2)}</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right text-sm">
                                {/* unit_price en lugar de precio_unitario */}
                                {formatCurrency(item.unit_price, currency)}
                              </td>
                              <td className="px-4 py-3 text-center text-sm">
                                {/* discount_percent en lugar de descuento_porcentaje */}
                                {parseFloat(item.discount_percent || 0) > 0 ? (
                                  <span className="text-red-600 font-semibold">{parseFloat(item.discount_percent).toFixed(0)}%</span>
                                ) : <span className="text-dark-light">-</span>}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold">
                                {formatCurrency(item.subtotal, currency)}
                              </td>
                              <td className="px-4 py-3 text-right text-sm text-dark-light">
                                {/* tax_amount en lugar de itbis */}
                                {formatCurrency(item.tax_amount || 0, currency)}
                              </td>
                              <td className="px-4 py-3 text-right font-bold text-primary-600">
                                {formatCurrency(item.total, currency)}
                              </td>
                              {modo === 'crear' && (
                                <td className="px-4 py-3 text-center">
                                  <button type="button" onClick={() => eliminarItem(index)}
                                    className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition">
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Totales */}
                {formData.items.length > 0 && (
                  <div className="bg-gradient-to-r from-primary-100 to-accent-light/20 rounded-xl p-6 border-2 border-primary-500/30">
                    <h3 className="text-lg font-bold text-dark-DEFAULT mb-4 flex items-center">
                      <Calculator className="h-5 w-5 mr-2" />Resumen de Totales
                    </h3>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-dark-light font-semibold">Moneda:</span>
                        <span className="text-lg font-semibold text-dark-DEFAULT">{currency}</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-dark-light font-semibold">Subtotal:</span>
                        <span className="text-xl font-bold text-dark-DEFAULT">{formatCurrency(totales.subtotal, currency)}</span>
                      </div>
                      {parseFloat(totales.exemptSubtotal) > 0 && (
                        <div className="flex justify-between items-center">
                          <span className="text-dark-light font-semibold">Exento:</span>
                          <span className="text-lg font-semibold text-dark-DEFAULT">{formatCurrency(totales.exemptSubtotal, currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-dark-light font-semibold">ITBIS:</span>
                        <span className="text-lg font-semibold text-dark-DEFAULT">{formatCurrency(totales.tax, currency)}</span>
                      </div>
                      {parseFloat(formData.discount_percent) > 0 && (
                        <div className="flex justify-between items-center text-red-600">
                          <span className="font-semibold">Descuento ({parseFloat(formData.discount_percent).toFixed(2)}%):</span>
                          <span className="text-lg font-semibold">-{formatCurrency(totales.discount, currency)}</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center">
                        <span className="text-dark-light font-semibold">Total bruto:</span>
                        <span className="text-lg font-semibold text-dark-DEFAULT">{formatCurrency(totales.grossTotal, currency)}</span>
                      </div>
                      {parseFloat(formData.retention_rate || 0) > 0 && (
                        <div className="flex justify-between items-center text-sky-700">
                          <span className="font-semibold">Retencion ({parseFloat(formData.retention_rate).toFixed(2)}%):</span>
                          <span className="text-lg font-semibold">-{formatCurrency(totales.retention, currency)}</span>
                        </div>
                      )}
                      <div className="border-t-2 border-primary-500 pt-3">
                        <div className="flex justify-between items-center">
                          <span className="text-xl font-bold text-dark-DEFAULT">TOTAL:</span>
                          <span className="text-3xl font-bold text-primary-600">{formatCurrency(totales.total, currency)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* notes / terms en lugar de notas / terminos_condiciones */}
                {modo === 'crear' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <FieldLabel help={FIELD_HELP.notes} className="block text-sm font-semibold text-dark-light mb-2">
                        <FileText className="inline h-4 w-4 mr-1" />Notas
                      </FieldLabel>
                      <textarea name="notes" value={formData.notes} onChange={handleChange} rows={3}
                        placeholder="Gracias por su compra..."
                        className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                    </div>
                    <div>
                      <FieldLabel help={FIELD_HELP.additionalTerms} className="block text-sm font-semibold text-dark-light mb-2">
                        <FileText className="inline h-4 w-4 mr-1" />Condiciones adicionales
                      </FieldLabel>
                      <textarea name="terms_additional" value={formData.terms_additional} onChange={handleChange} rows={3}
                        placeholder="Ejemplo: después del vencimiento no se aceptan ajustes sin aprobación."
                        className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                    </div>
                  </div>
                )}

                {/* Ver factura existente */}
                {modo === 'ver' && currentFactura && (
                  <div className="space-y-4">
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      <div className="rounded-2xl border border-primary-500/20 bg-primary-50 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Condición de pago</p>
                        <p className="mt-2 text-sm font-bold text-dark-DEFAULT">
                          {currentPaymentTermsDays <= 0 ? 'Pago inmediato' : `${currentPaymentTermsDays} días calendario`}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-dark-light">
                          {describePaymentCondition(currentPaymentTermsDays)}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-dark-light">
                          {describeOverduePolicy(currentOverduePolicy)}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-secondary-300 bg-white p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Entrega por correo</p>
                            <p className="mt-2 text-sm font-bold text-dark-DEFAULT">
                              {currentFactura.customers?.email || 'Cliente sin correo registrado'}
                            </p>
                            <p className="mt-2 text-sm leading-6 text-dark-light">
                              Reenvía la factura con su PDF y los términos activos de esta emisión.
                            </p>
                          </div>
                          {canSendInvoiceEmail ? (
                            <button
                              type="button"
                              onClick={handleSendInvoiceEmail}
                              disabled={sendingEmail || !currentFactura.customers?.email}
                              className="inline-flex items-center gap-2 rounded-xl border border-primary-500/30 bg-primary-50 px-4 py-2.5 text-sm font-bold text-dark-DEFAULT transition hover:bg-primary-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Mail className="h-4 w-4" />
                              <span>{sendingEmail ? 'Enviando...' : 'Enviar factura'}</span>
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-secondary-300 bg-white p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Verificacion publica</p>
                        <p className="mt-2 text-sm font-bold text-dark-DEFAULT">
                          {currentFactura.verification_code || 'Codigo no disponible'}
                        </p>
                        <p className="mt-2 text-sm leading-6 text-dark-light">
                          Este es el mismo enlace que usa el QR del PDF y el correo de entrega. Si Stripe esta activo, aqui mismo el cliente tambien puede pagar online.
                        </p>
                        {currentFactura.verification_url ? (
                          <a
                            href={currentFactura.verification_url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-3 inline-flex break-all text-sm font-semibold text-primary-700 hover:text-primary-800"
                          >
                            {currentFactura.verification_url}
                          </a>
                        ) : null}
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
                      <div className="rounded-2xl border border-primary-500/20 bg-primary-50 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Total original</p>
                        <p className="mt-2 text-xl font-bold text-dark-DEFAULT">{formatCurrency(originalTotal, currency)}</p>
                      </div>
                      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-700">Notas de credito</p>
                        <p className="mt-2 text-xl font-bold text-amber-700">{formatCurrency(creditNotesTotal, currency)}</p>
                      </div>
                      <div className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-sky-700">Notas de debito</p>
                        <p className="mt-2 text-xl font-bold text-sky-700">{formatCurrency(debitNotesTotal, currency)}</p>
                      </div>
                      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-emerald-700">Total neto</p>
                        <p className="mt-2 text-xl font-bold text-emerald-700">{formatCurrency(netTotal, currency)}</p>
                      </div>
                      <div className="rounded-2xl border border-secondary-300 bg-white p-4">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Pendiente actual</p>
                        <p className="mt-2 text-xl font-bold text-dark-DEFAULT">{formatCurrency(pendingBalance, currency)}</p>
                      </div>
                    </div>

                    <div className="rounded-2xl border-2 border-secondary-200 bg-secondary-50 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-dark-DEFAULT">Ajustes asociados</p>
                          <p className="text-sm text-dark-light">
                            Creditos y debitos aplicados a esta factura para reflejar su balance real.
                          </p>
                        </div>
                        <span className="rounded-full border border-secondary-300 bg-white px-3 py-1 text-xs font-bold text-dark-light">
                          {adjustmentNotes.length} registradas
                        </span>
                      </div>

                      {adjustmentNotes.length === 0 ? (
                        <div className="mt-4 rounded-2xl border border-dashed border-secondary-300 bg-white px-4 py-6 text-sm text-dark-light">
                          Esta factura todavia no tiene notas de ajuste.
                        </div>
                      ) : (
                        <div className="mt-4 space-y-3">
                          {adjustmentNotes.map((note) => {
                            const isDebit = note.note_type === 'debito'
                            const NoteIcon = isDebit ? ArrowUpRight : ArrowDownRight
                            const amountClass = isDebit ? 'text-sky-700' : 'text-amber-700'
                            const badgeClass = isDebit
                              ? 'border-sky-200 bg-sky-50 text-sky-700'
                              : 'border-amber-200 bg-amber-50 text-amber-700'

                            return (
                              <div key={note.id} className="rounded-2xl border border-secondary-300 bg-white p-4">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-bold text-dark-DEFAULT">{note.note_number || `Nota #${note.id}`}</p>
                                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-semibold ${badgeClass}`}>
                                        <NoteIcon className="h-3.5 w-3.5" />
                                        <span>{isDebit ? 'Debito' : 'Credito'}</span>
                                      </span>
                                    </div>
                                    <p className="mt-1 text-sm text-dark-light">{note.reason || 'Sin motivo'}</p>
                                    {note.description ? (
                                      <p className="mt-2 text-sm text-dark-light">{note.description}</p>
                                    ) : null}
                                  </div>
                                  <div className="text-right">
                                    <p className={`font-bold ${amountClass}`}>
                                      {formatCurrency(note.display_amount ?? Math.abs(note.amount || 0), currency)}
                                    </p>
                                    {note.created_at ? (
                                      <p className="mt-1 text-xs text-dark-light">
                                        {new Date(note.created_at).toLocaleString('es-DO')}
                                      </p>
                                    ) : null}
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>

                    {canManageAdjustmentNotes ? (
                      <div className="rounded-2xl border-2 border-primary-500/20 bg-primary-50 p-4">
                        <div className="mb-4">
                          <p className="text-base font-bold text-dark-DEFAULT">Emitir ajuste</p>
                          <p className="text-sm text-dark-light">
                            Usa una nota de credito para reducir el balance o una nota de debito para incrementarlo.
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div className="grid gap-4 md:grid-cols-3">
                            <div>
                              <FieldLabel help={FIELD_HELP.adjustmentType}>Tipo</FieldLabel>
                              <select
                                name="note_type"
                                value={creditNoteForm.note_type}
                                onChange={handleCreditNoteChange}
                                className="w-full rounded-lg border-2 border-secondary-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
                              >
                                <option value="credito" disabled={pendingBalance <= 0}>Nota de credito</option>
                                <option value="debito">Nota de debito</option>
                              </select>
                            </div>
                            <div>
                              <FieldLabel help={FIELD_HELP.adjustmentAmount}>Monto</FieldLabel>
                              <input
                                type="number"
                                name="amount"
                                value={creditNoteForm.amount}
                                onChange={handleCreditNoteChange}
                                min="0.01"
                                max={isCreditAdjustment && pendingBalance > 0 ? pendingBalance : undefined}
                                step="0.01"
                                placeholder="0.00"
                                className="w-full rounded-lg border-2 border-secondary-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <FieldLabel help={FIELD_HELP.adjustmentReason}>Motivo</FieldLabel>
                              <select
                                name="reason"
                                value={creditNoteForm.reason}
                                onChange={handleCreditNoteChange}
                                className="w-full rounded-lg border-2 border-secondary-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
                              >
                                {adjustmentReasonOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="rounded-xl border border-secondary-300 bg-white px-4 py-3 text-sm text-dark-light">
                            {isCreditAdjustment
                              ? `Disponible para credito: ${formatCurrency(pendingBalance, currency)}.`
                              : 'La nota de debito incrementa el balance pendiente de la factura.'}
                          </div>

                          <div>
                            <FieldLabel help={FIELD_HELP.adjustmentDescription}>Descripcion</FieldLabel>
                            <textarea
                              name="description"
                              rows={3}
                              value={creditNoteForm.description}
                              onChange={handleCreditNoteChange}
                              placeholder="Detalle opcional para dejar trazabilidad del ajuste."
                              className="w-full rounded-lg border-2 border-secondary-300 px-4 py-2 focus:border-primary-500 focus:outline-none"
                            />
                          </div>

                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={handleCreateCreditNote}
                              disabled={creditNoteLoading}
                              className="inline-flex items-center gap-2 rounded-lg bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Save className="h-4 w-4" />
                              <span>{creditNoteLoading ? 'Emitiendo...' : adjustmentFormSubmitLabel}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {(currentFactura.audit_history || []).length > 0 ? (
                      <div className="rounded-2xl border border-secondary-300 bg-white p-4">
                        <div className="flex items-center gap-2">
                          <History className="h-4 w-4 text-primary-500" />
                          <div>
                            <p className="text-sm font-bold text-dark-DEFAULT">Historial de auditoria</p>
                            <p className="text-sm text-dark-light">Eventos clave registrados sobre esta factura.</p>
                          </div>
                        </div>
                        <div className="mt-4 space-y-3">
                          {(currentFactura.audit_history || []).map((entry) => {
                            const actorName = [entry.users?.first_name, entry.users?.last_name].filter(Boolean).join(' ') || entry.users?.email || 'Sistema'
                            return (
                              <div key={`${entry.id}-${entry.created_at}`} className="rounded-xl border border-secondary-300 bg-secondary-50 p-3">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                  <div>
                                    <p className="font-semibold text-dark-DEFAULT">{entry.description || 'Evento registrado'}</p>
                                    <p className="mt-1 text-xs uppercase tracking-wide text-dark-light">{entry.action || 'evento'} ? {actorName}</p>
                                  </div>
                                  {entry.created_at ? (
                                    <p className="text-xs text-dark-light">{new Date(entry.created_at).toLocaleString('es-DO')}</p>
                                  ) : null}
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    ) : null}

                    {currentFactura.notes && (
                      <div>
                        <FieldLabel help={FIELD_HELP.notes} className="block text-sm font-semibold text-dark-light mb-2">Notas:</FieldLabel>
                        <p className="text-dark-DEFAULT bg-secondary-100 p-3 rounded-lg">{currentFactura.notes}</p>
                      </div>
                    )}
                    {currentFactura.terms && (
                      <div>
                        <FieldLabel help={FIELD_HELP.additionalTerms} className="block text-sm font-semibold text-dark-light mb-2">Términos y condiciones:</FieldLabel>
                        <p className="text-dark-DEFAULT bg-secondary-100 p-3 rounded-lg">{currentFactura.terms}</p>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          {!loadingData && (
            <div className="flex justify-end space-x-4 p-6 border-t-2 border-secondary-200 bg-secondary-50">
              <button type="button" onClick={onClose}
                className="px-6 py-3 border-2 border-secondary-300 text-dark-light rounded-lg font-semibold hover:bg-secondary-100 transition">
                {modo === 'ver' ? 'Cerrar' : 'Cancelar'}
              </button>
              {modo === 'crear' && (
                <button type="submit" disabled={loading || formData.items.length === 0}
                  className="flex items-center space-x-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT px-6 py-3 rounded-lg font-bold transition disabled:opacity-50 disabled:cursor-not-allowed">
                  <Save className="h-5 w-5" />
                  <span>{loading ? 'Guardando...' : 'Crear Factura'}</span>
                </button>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  )
}

