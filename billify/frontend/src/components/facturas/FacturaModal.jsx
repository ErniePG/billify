import { useState, useEffect } from 'react'
import { 
  X, Save, Plus, Trash2, Search,
  User, Building2, Calendar, FileText,
  Package, Percent, Calculator
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { calcDueDate, formatCurrency, todayISO } from '../../utils/formatters'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const buildInvoiceForm = (companySettings = {}) => {
  const issueDate = todayISO()
  const paymentTermsDays = Number.parseInt(companySettings.payment_terms_days, 10) || 0

  return {
    branch_id: '',
    customer_id: '',
    issue_date: issueDate,
    due_date: calcDueDate(issueDate, paymentTermsDays),
    items: [],
    discount_percent: 0,
    notes: companySettings.default_invoice_notes || '',
    terms: ''
  }
}

export default function FacturaModal({ factura, empresaId, modo = 'crear', onClose, onSuccess }) {
  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(false)
  const { companySettings } = useCompanySettings(empresaId, { enabled: Boolean(empresaId) })
  const currency = companySettings.currency
  const defaultTaxRate = companySettings.tax_rate || 18

  // Catálogos
  const [clientes, setClientes] = useState([])
  const [productos, setProductos] = useState([])
  const [sucursales, setSucursales] = useState([])

  // FormData con los nuevos nombres de columna
  const [formData, setFormData] = useState(() => buildInvoiceForm(companySettings))

  // Item temporal para agregar
  const [itemTemp, setItemTemp] = useState({ product_id: '', quantity: 1, discount_percent: 0 })
  const [searchProducto, setSearchProducto] = useState('')
  const [showProductoSearch, setShowProductoSearch] = useState(false)

  useEffect(() => {
    if (empresaId) cargarCatalogos()
  }, [empresaId])

  useEffect(() => {
    if (modo === 'ver' && factura) cargarFacturaCompleta()
  }, [modo, factura])

  useEffect(() => {
    if (modo !== 'crear') return

    setFormData((current) => ({
      ...current,
      due_date: current.due_date || calcDueDate(current.issue_date, companySettings.payment_terms_days || 0),
      notes: current.notes || companySettings.default_invoice_notes || '',
    }))
  }, [companySettings.default_invoice_notes, companySettings.payment_terms_days, modo])

  const cargarCatalogos = async () => {
    setLoadingData(true)
    try {
      const token = localStorage.getItem('token')

      // Nuevos endpoints: /customers, /products, /branches con company_id
      const [clientesRes, productosRes, sucursalesRes] = await Promise.all([
        fetch(`${API_URL}/customers?company_id=${empresaId}`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/products?company_id=${empresaId}`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/branches?company_id=${empresaId}`, { headers: { 'Authorization': `Bearer ${token}` } })
      ])

      const clientesData = await clientesRes.json()
      const productosData = await productosRes.json()
      const sucursalesData = await sucursalesRes.json()

      if (clientesData.success) setClientes(clientesData.data || [])
      if (productosData.success) setProductos(productosData.data || [])

      // branches retorna data.data (consistente, no data.sucursales)
      if (sucursalesData.success) {
        const branches = sucursalesData.data || []
        setSucursales(branches)

        if (branches.length > 0) {
          // is_main en lugar de is_principal
          const principal = branches.find(s => s.is_main)
          setFormData(prev => ({
            ...prev,
            branch_id: (principal || branches[0]).id
          }))
        }
      }
    } catch (error) {
      console.error('Error cargando catálogos:', error)
      toast.error('Error al cargar datos necesarios')
    } finally { setLoadingData(false) }
  }

  const cargarFacturaCompleta = () => {
    if (!factura) return
    // Mapear desde los nuevos nombres de columna
    setFormData({
      branch_id: factura.branch_id,
      customer_id: factura.customer_id,
      issue_date: factura.issue_date,
      due_date: factura.due_date || '',
      items: factura.items || [],
      discount_percent: factura.discount_percent || 0,
      notes: factura.notes || '',
      terms: factura.terms || ''
    })
  }

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => {
      const nextForm = { ...prev, [name]: value }

      if (name === 'issue_date' && modo === 'crear') {
        const currentAutoDueDate = calcDueDate(prev.issue_date, companySettings.payment_terms_days || 0)
        if (!prev.due_date || prev.due_date === currentAutoDueDate) {
          nextForm.due_date = calcDueDate(value, companySettings.payment_terms_days || 0)
        }
      }

      return nextForm
    })
  }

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
    if (itemTemp.quantity <= 0) { toast.error('La cantidad debe ser mayor a 0'); return }

    const producto = productos.find(p => p.id === parseInt(itemTemp.product_id))
    if (!producto) { toast.error('Producto no encontrado'); return }

    // track_stock en lugar de controla_stock
    if (producto.track_stock && producto.stock < itemTemp.quantity) {
      toast.error(`Stock insuficiente. Disponible: ${producto.stock}`); return
    }

    // Verificar si ya existe
    if (formData.items.find(item => item.product_id === producto.id)) {
      toast.error('Este producto ya está en la factura'); return
    }

    // Calcular totales — price en lugar de precio, has_tax/tax_rate en lugar de itbis/tasa_itbis
    const qty = parseFloat(itemTemp.quantity)
    const unitPrice = parseFloat(producto.price)
    const discPct = parseFloat(itemTemp.discount_percent || 0)

    const grossSubtotal = qty * unitPrice
    const discountAmount = grossSubtotal * (discPct / 100)
    const subtotal = grossSubtotal - discountAmount

    let taxAmount = 0
    if (producto.has_tax) {
      const taxRate = parseFloat(producto.tax_rate || defaultTaxRate)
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
      tax_rate: producto.tax_rate || defaultTaxRate,
      tax_amount: taxAmount,
      subtotal: subtotal,
      total: total
    }

    setFormData(prev => ({ ...prev, items: [...prev.items, nuevoItem] }))
    setItemTemp({ product_id: '', quantity: 1, discount_percent: 0 })
    setSearchProducto('')
    toast.success('Producto agregado')
  }

  const eliminarItem = (index) => {
    setFormData(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== index) }))
  }

  const actualizarCantidadItem = (index, nuevaCantidad) => {
    if (nuevaCantidad <= 0) return
    const items = [...formData.items]
    const item = items[index]

    const qty = parseFloat(nuevaCantidad)
    const gross = qty * parseFloat(item.unit_price)
    const discountAmount = gross * (parseFloat(item.discount_percent || 0) / 100)
    const subtotal = gross - discountAmount
    const taxAmount = item.has_tax ? subtotal * (parseFloat(item.tax_rate || defaultTaxRate) / 100) : 0
    const total = subtotal + taxAmount

    items[index] = { ...item, quantity: qty, discount_amount: discountAmount, subtotal, tax_amount: taxAmount, total }
    setFormData(prev => ({ ...prev, items }))
  }

  const calcularTotales = () => {
    const subtotal = formData.items.reduce((sum, item) => sum + parseFloat(item.subtotal || 0), 0)
    const taxTotal = formData.items.reduce((sum, item) => sum + parseFloat(item.tax_amount || 0), 0)
    const discPct = parseFloat(formData.discount_percent || 0)
    const discountMonto = subtotal * (discPct / 100)
    const total = subtotal + taxTotal - discountMonto

    return {
      subtotal: subtotal.toFixed(2),
      tax: taxTotal.toFixed(2),
      discount: discountMonto.toFixed(2),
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
      const token = localStorage.getItem('token')

      // Nuevo endpoint: /invoices con los nuevos nombres de campo
      const payload = {
        company_id: empresaId,
        branch_id: parseInt(formData.branch_id),
        customer_id: parseInt(formData.customer_id),
        issue_date: formData.issue_date,
        due_date: formData.due_date || null,
        items: formData.items.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity,
          discount_percent: item.discount_percent || 0
        })),
        discount_percent: parseFloat(formData.discount_percent || 0),
        notes: formData.notes,
        terms: formData.terms
      }

      const response = await fetch(`${API_URL}/invoices`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await response.json()

      if (!response.ok || !data.success) throw new Error(data.error || 'Error al crear factura')

      // invoice_number en lugar de numero_factura
      toast.success(`Factura ${data.data.invoice_number} creada exitosamente`)
      onSuccess()
    } catch (error) {
      toast.error(error.message)
    } finally { setLoading(false) }
  }

  // Filtrar productos — name / code en lugar de nombre / codigo
  const productosDisponibles = productos.filter(
    (producto) => !formData.items.some((item) => item.product_id === producto.id)
  )

  const productosFiltrados = productosDisponibles.filter((producto) => {
    const search = searchProducto.trim().toLowerCase()
    if (!search) return true

    return (
      producto.name?.toLowerCase().includes(search) ||
      producto.code?.toLowerCase().includes(search)
    )
  }).slice(0, 8)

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
                {modo === 'ver' ? `Factura ${factura?.invoice_number}` : 'Nueva Factura'}
              </h2>
              {modo === 'ver' && factura && (
                <p className="text-sm text-dark-DEFAULT/80 mt-1">
                  {/* customers.name / issue_date en lugar de clientes.nombre / fecha_emision */}
                  Cliente: {factura.customers?.name} • Fecha: {new Date(factura.issue_date).toLocaleDateString('es-DO')}
                </p>
              )}
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg transition">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto" style={{ maxHeight: 'calc(95vh - 180px)' }}>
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
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      <Building2 className="inline h-4 w-4 mr-1" />
                      Sucursal <span className="text-red-500">*</span>
                    </label>
                    <select name="branch_id" value={formData.branch_id} onChange={handleChange}
                      disabled={modo === 'ver'} required
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100">
                      <option value="">Seleccionar...</option>
                      {sucursales.map(s => (
                        <option key={s.id} value={s.id}>
                          {/* name en lugar de nombre, is_main en lugar de is_principal */}
                          {s.name} {s.is_main && '⭐'}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* customer_id en lugar de cliente_id */}
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      <User className="inline h-4 w-4 mr-1" />
                      Cliente <span className="text-red-500">*</span>
                    </label>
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
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Fecha Emisión <span className="text-red-500">*</span>
                    </label>
                    <input type="date" name="issue_date" value={formData.issue_date} onChange={handleChange}
                      disabled={modo === 'ver'} required
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* due_date en lugar de fecha_vencimiento */}
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      <Calendar className="inline h-4 w-4 mr-1" />
                      Fecha Vencimiento (opcional)
                    </label>
                    <input type="date" name="due_date" value={formData.due_date} onChange={handleChange}
                      disabled={modo === 'ver'}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
                  </div>

                  {/* discount_percent en lugar de descuento_porcentaje */}
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      <Percent className="inline h-4 w-4 mr-1" />
                      Descuento General (%)
                    </label>
                    <input type="number" name="discount_percent" value={formData.discount_percent}
                      onChange={handleChange} disabled={modo === 'ver'} min="0" max="100" step="0.01"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 disabled:bg-gray-100" />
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
                        <label className="block text-sm font-semibold text-dark-light mb-2">
                          Producto <span className="text-red-500">*</span>
                        </label>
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
                                {productosDisponibles.length === 0
                                  ? 'Esta empresa no tiene productos disponibles para agregar.'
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
                        <label className="block text-sm font-semibold text-dark-light mb-2">
                          Cantidad <span className="text-red-500">*</span>
                        </label>
                        <input type="number" name="quantity" value={itemTemp.quantity}
                          onChange={handleItemTempChange} min="0.01" step="0.01"
                          className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                      </div>

                      {/* discount_percent en lugar de descuento_porcentaje */}
                      <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-dark-light mb-2">Desc. (%)</label>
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
                                    min="0.01" step="0.01"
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
                        <span className="text-dark-light font-semibold">Subtotal:</span>
                        <span className="text-xl font-bold text-dark-DEFAULT">{formatCurrency(totales.subtotal, currency)}</span>
                      </div>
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
                      <label className="block text-sm font-semibold text-dark-light mb-2">
                        <FileText className="inline h-4 w-4 mr-1" />Notas
                      </label>
                      <textarea name="notes" value={formData.notes} onChange={handleChange} rows={3}
                        placeholder="Gracias por su compra..."
                        className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-dark-light mb-2">
                        <FileText className="inline h-4 w-4 mr-1" />Términos y Condiciones
                      </label>
                      <textarea name="terms" value={formData.terms} onChange={handleChange} rows={3}
                        placeholder="Pago a 30 días..."
                        className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                    </div>
                  </div>
                )}

                {/* Ver factura existente */}
                {modo === 'ver' && factura && (
                  <div className="space-y-4">
                    {factura.notes && (
                      <div>
                        <label className="block text-sm font-semibold text-dark-light mb-2">Notas:</label>
                        <p className="text-dark-DEFAULT bg-secondary-100 p-3 rounded-lg">{factura.notes}</p>
                      </div>
                    )}
                    {factura.terms && (
                      <div>
                        <label className="block text-sm font-semibold text-dark-light mb-2">Términos:</label>
                        <p className="text-dark-DEFAULT bg-secondary-100 p-3 rounded-lg">{factura.terms}</p>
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
