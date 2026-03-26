import { useState, useEffect } from 'react'
import {
  Plus, Search, Package, Edit, Trash2,
  DollarSign, TrendingUp, Tag, Upload,
  X, Loader2, Building2, ChevronDown, Save
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { useAuthStore } from '../../store/authStore'
import { empresasApi } from '../../hooks/useApi'
import { formatCurrency } from '../../utils/formatters'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const buildEmptyForm = (defaultTaxRate = 18) => ({
  code: '', name: '', description: '', category_id: '',
  type: 'producto', price: '', cost: '',
  has_tax: true, tax_rate: defaultTaxRate,
  unit_of_measure: 'unidad',
  stock: 0, min_stock: 0, track_stock: false, image_url: ''
})

export default function ProductosPage() {
  const { user } = useAuthStore()
  const [searchTerm, setSearchTerm] = useState('')
  const [filterTipo, setFilterTipo] = useState('all')
  const [productos, setProductos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [empresas, setEmpresas] = useState([])
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null)
  const [stats, setStats] = useState({})
  const [isLoading, setIsLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [productoEditando, setProductoEditando] = useState(null)
  const [uploadingImage, setUploadingImage] = useState(false)

  // FormData con los nuevos nombres de columna
  const { companySettings } = useCompanySettings(empresaSeleccionada)
  const currency = companySettings.currency
  const defaultTaxRate = companySettings.tax_rate || 18
  const [formData, setFormData] = useState(buildEmptyForm())

  useEffect(() => { fetchEmpresas() }, [user])
  useEffect(() => { if (empresaSeleccionada) cargarDatos() }, [empresaSeleccionada])

  const fetchEmpresas = async () => {
    try {
      const result = await empresasApi.getAll()
      if (result.success && result.data) {
        setEmpresas(result.data)

        if (result.data.length > 0) {
          const defaultCompanyId =
            result.data.find((empresa) => empresa.id === user?.company_id)?.id ||
            result.data[0].id

          setEmpresaSeleccionada(defaultCompanyId)
        } else {
          setEmpresaSeleccionada(null)
        }
      }
    } catch { toast.error('Error al cargar empresas') }
  }

  const cargarDatos = async () => {
    setIsLoading(true)
    try {
      await Promise.all([cargarProductos(), cargarCategorias(), cargarStats()])
    } finally { setIsLoading(false) }
  }

  const cargarProductos = async () => {
    const token = localStorage.getItem('token')
    // Nuevo endpoint: /products con company_id
    const res = await fetch(`${API_URL}/products?company_id=${empresaSeleccionada}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const result = await res.json()
    if (result.success) setProductos(result.data)
  }

  const cargarCategorias = async () => {
    const token = localStorage.getItem('token')
    // Nuevo endpoint: /categories
    const res = await fetch(`${API_URL}/categories`, { headers: { 'Authorization': `Bearer ${token}` } })
    const result = await res.json()
    if (result.success) setCategorias(result.data)
  }

  const cargarStats = async () => {
    const token = localStorage.getItem('token')
    // Nuevo endpoint: /products/stats con company_id
    const res = await fetch(`${API_URL}/products/stats?company_id=${empresaSeleccionada}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    const result = await res.json()
    if (result.success) {
      setStats({
        total: result.data.total_products || 0,
        productos: result.data.physical_products || 0,
        servicios: result.data.services || 0,
        valor_total: result.data.inventory_value || 0,
        stock_bajo: result.data.low_stock || 0
      })
    }
  }

  const abrirModal = (producto = null) => {
    if (!empresaSeleccionada) { toast.error('Selecciona una empresa primero'); return }
    if (producto) {
      setProductoEditando(producto)
      // Mapear desde los nuevos nombres de columna del backend
      setFormData({
        code: producto.code || '',
        name: producto.name || '',
        description: producto.description || '',
        category_id: producto.category_id || '',
        type: producto.type || 'producto',
        price: producto.price || '',
        cost: producto.cost || '',
        has_tax: producto.has_tax !== false,
        tax_rate: producto.tax_rate || defaultTaxRate,
        unit_of_measure: producto.unit_of_measure || 'unidad',
        stock: producto.stock || 0,
        min_stock: producto.min_stock || 0,
        track_stock: producto.track_stock || false,
        image_url: producto.image_url || ''
      })
    } else {
      setProductoEditando(null)
      setFormData(buildEmptyForm(defaultTaxRate))
    }
    setIsModalOpen(true)
  }

  const cerrarModal = () => {
    setIsModalOpen(false)
    setProductoEditando(null)
    setFormData(buildEmptyForm(defaultTaxRate))
  }

  const onChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const token = localStorage.getItem('token')
      // Nuevos endpoints: /products (POST) y /products/:id (PUT)
      const url = productoEditando
        ? `${API_URL}/products/${productoEditando.id}`
        : `${API_URL}/products`
      const method = productoEditando ? 'PUT' : 'POST'

      const body = { ...formData, company_id: empresaSeleccionada }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(body)
      })
      const result = await res.json()
      if (result.success) {
        toast.success(productoEditando ? 'Producto actualizado' : 'Producto creado')
        cerrarModal()
        cargarDatos()
      } else throw new Error(result.error)
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('¿Seguro de eliminar este producto?')) return
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /products/:id
      const res = await fetch(`${API_URL}/products/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await res.json()
      if (result.success) { toast.success('Producto eliminado'); cargarDatos() }
      else throw new Error(result.error)
    } catch (error) { toast.error(error.message) }
  }

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingImage(true)
    try {
      const token = localStorage.getItem('token')
      const fd = new FormData()
      fd.append('file', file)
      // Nuevo endpoint: /products/upload-image
      const res = await fetch(`${API_URL}/products/upload-image`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: fd
      })
      const result = await res.json()
      if (result.success) {
        setFormData(prev => ({ ...prev, image_url: result.data.url }))
        toast.success('Imagen subida')
      } else throw new Error(result.error)
    } catch { toast.error('Error al subir imagen') }
    finally { setUploadingImage(false) }
  }

  const getStockBadge = (producto) => {
    if (!producto.track_stock) return null
    if (producto.stock === 0) return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border-2 border-red-300">Agotado</span>
    if (producto.stock < 10) return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-yellow-100 text-yellow-800 border-2 border-yellow-300">Stock Bajo</span>
    return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border-2 border-green-300">Disponible</span>
  }

  // Filtrar usando los nuevos nombres: name, code
  const productosFiltrados = productos.filter(p => {
    const matchSearch = p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        p.code?.toLowerCase().includes(searchTerm.toLowerCase())
    const matchTipo = filterTipo === 'all' || p.type === filterTipo
    return matchSearch && matchTipo
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Productos y Servicios</h1>
            <p className="text-dark-light mt-2">Administra tu catálogo</p>
          </div>
          <button
            onClick={() => abrirModal()}
            disabled={!empresaSeleccionada}
            className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <Plus className="h-5 w-5" /><span>Nuevo Producto</span>
          </button>
        </div>
      </div>

      {/* Selector empresa */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4">
        <div className="relative">
          <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary-500" />
          <select
            value={empresaSeleccionada || ''}
            onChange={(e) => setEmpresaSeleccionada(Number(e.target.value))}
            className="w-full pl-10 pr-10 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold appearance-none"
          >
            {empresas.length === 0 && <option value="">Cargando empresas...</option>}
            {empresas.map((empresa) => (
              <option key={empresa.id} value={empresa.id}>{empresa.legal_name}</option>
            ))}
          </select>
          <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light pointer-events-none" />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total', value: stats.total || 0, color: 'bg-primary-500', icon: Package },
          { label: 'Servicios', value: stats.servicios || 0, color: 'bg-accent-light', icon: Tag },
          { label: 'Valor Inventario', value: formatCurrency(stats.valor_total || 0, currency), color: 'bg-dark-light', icon: DollarSign },
          { label: 'Stock Bajo', value: stats.stock_bajo || 0, color: 'bg-red-500', icon: TrendingUp },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
            <div className={`${s.color} p-3 rounded-xl`}><s.icon className="h-6 w-6 text-white" /></div>
            <div><p className="text-sm font-semibold text-dark-light">{s.label}</p><p className="text-xl font-bold text-dark-DEFAULT">{s.value}</p></div>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
            <input type="text" placeholder="Buscar por código o nombre..." value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent" />
          </div>
          <select value={filterTipo} onChange={(e) => setFilterTipo(e.target.value)}
            className="px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-dark-DEFAULT">
            <option value="all">Todos</option>
            <option value="producto">Productos</option>
            <option value="servicio">Servicios</option>
          </select>
        </div>
      </div>

      {/* Grid de productos */}
      {!empresaSeleccionada ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Building2 className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-lg font-semibold text-dark-DEFAULT">Selecciona una empresa para ver o crear productos</p>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center py-12"><Loader2 className="h-8 w-8 text-primary-500 animate-spin" /></div>
      ) : productosFiltrados.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Package className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-dark-light text-lg">No hay productos disponibles</p>
          <button
            onClick={() => abrirModal()}
            disabled={!empresaSeleccionada}
            className="mt-4 text-primary-600 hover:text-primary-700 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Crear primer producto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {productosFiltrados.map((producto) => (
            <div key={producto.id} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all hover:scale-105">
              {/* image_url en lugar de imagen_url */}
              {producto.image_url && (
                <img src={producto.image_url} alt={producto.name} className="w-full h-40 object-cover rounded-lg mb-4" />
              )}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center space-x-3">
                  {/* type en lugar de tipo */}
                  <div className={`w-12 h-12 ${producto.type === 'producto' ? 'bg-primary-500' : 'bg-accent-light'} rounded-xl flex items-center justify-center`}>
                    {producto.type === 'producto' ? <Package className="h-6 w-6 text-dark-DEFAULT" /> : <Tag className="h-6 w-6 text-dark-DEFAULT" />}
                  </div>
                  <div>
                    {/* code en lugar de codigo */}
                    <p className="text-xs font-semibold text-dark-light">{producto.code}</p>
                    {/* name en lugar de nombre */}
                    <h3 className="font-bold text-dark-DEFAULT">{producto.name}</h3>
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-r from-primary-50 to-white rounded-lg p-4 mb-4 border-2 border-primary-200">
                <p className="text-xs font-semibold text-dark-light mb-1">Precio</p>
                <div className="flex items-baseline space-x-2">
                  {/* price en lugar de precio */}
                  <p className="text-2xl font-bold text-dark-DEFAULT">{formatCurrency(producto.price, currency)}</p>
                  {/* has_tax en lugar de itbis */}
                  {producto.has_tax && <span className="text-xs font-semibold text-primary-600">+ITBIS</span>}
                </div>
              </div>

              {/* track_stock en lugar de controla_stock */}
              {producto.type === 'producto' && producto.track_stock && (
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-semibold text-dark-light">Stock:</span>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-bold text-dark-DEFAULT">{producto.stock}</span>
                    {getStockBadge(producto)}
                  </div>
                </div>
              )}

              <div className="flex items-center space-x-2 pt-4 border-t-2 border-primary-500/20">
                <button onClick={() => abrirModal(producto)} className="flex-1 p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1">
                  <Edit className="h-4 w-4" /><span className="text-sm">Editar</span>
                </button>
                <button onClick={() => handleDelete(producto.id)} className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border-4 border-primary-500 my-8">
            <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-dark-DEFAULT">
                  {productoEditando ? 'Editar Producto' : 'Nuevo Producto'}
                </h2>
                <button onClick={cerrarModal} className="text-dark-DEFAULT hover:bg-dark-DEFAULT/10 p-2 rounded-lg transition">
                  <X className="h-6 w-6" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Tipo *</label>
                  {/* type en lugar de tipo */}
                  <select name="type" value={formData.type} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="producto">Producto</option>
                    <option value="servicio">Servicio</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Código *</label>
                  {/* code en lugar de codigo */}
                  <input type="text" name="code" value={formData.code} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                    required disabled={!!productoEditando} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-dark-light mb-2">Nombre *</label>
                {/* name en lugar de nombre */}
                <input type="text" name="name" value={formData.name} onChange={onChange}
                  className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" required />
              </div>

              <div>
                <label className="block text-sm font-semibold text-dark-light mb-2">Descripción</label>
                {/* description en lugar de descripcion */}
                <textarea name="description" value={formData.description} onChange={onChange} rows={3}
                  className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Categoría</label>
                  {/* category_id en lugar de categoria_id */}
                  <select name="category_id" value={formData.category_id} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Sin categoría</option>
                    {/* categories usan .name en lugar de .nombre */}
                    {categorias.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Unidad de Medida</label>
                  {/* unit_of_measure en lugar de unidad_medida */}
                  <select name="unit_of_measure" value={formData.unit_of_measure} onChange={onChange}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="unidad">Unidad</option>
                    <option value="caja">Caja</option>
                    <option value="kg">Kilogramo</option>
                    <option value="lb">Libra</option>
                    <option value="metro">Metro</option>
                    <option value="litro">Litro</option>
                    <option value="hora">Hora</option>
                    <option value="servicio">Servicio</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Precio ({currency}) *</label>
                  {/* price en lugar de precio */}
                  <input type="number" name="price" value={formData.price} onChange={onChange}
                    step="0.01" min="0" required
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Costo ({currency})</label>
                  {/* cost en lugar de costo */}
                  <input type="number" name="cost" value={formData.cost} onChange={onChange}
                    step="0.01" min="0"
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>

              {/* ITBIS — has_tax en lugar de itbis, tax_rate en lugar de tasa_itbis */}
              <div className="flex items-center space-x-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" name="has_tax" checked={formData.has_tax} onChange={onChange}
                    className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                  <span className="text-sm font-semibold text-dark-light">Aplica ITBIS</span>
                </label>
                {formData.has_tax && (
                  <div className="flex items-center space-x-2">
                    <label className="text-sm font-semibold text-dark-light">Tasa:</label>
                    <input type="number" name="tax_rate" value={formData.tax_rate} onChange={onChange}
                      step="0.01" min="0" max="100"
                      className="w-20 px-2 py-1 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500 text-center" />
                    <span className="text-sm text-dark-light">%</span>
                  </div>
                )}
              </div>

              {/* Stock — track_stock en lugar de controla_stock, min_stock en lugar de stock_minimo */}
              <div>
                <label className="flex items-center space-x-2 cursor-pointer mb-3">
                  <input type="checkbox" name="track_stock" checked={formData.track_stock} onChange={onChange}
                    className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                  <span className="text-sm font-semibold text-dark-light">Controlar inventario</span>
                </label>
                {formData.track_stock && (
                  <div className="grid grid-cols-2 gap-4 pl-7">
                    <div>
                      <label className="block text-sm font-semibold text-dark-light mb-2">Stock Actual</label>
                      <input type="number" name="stock" value={formData.stock} onChange={onChange} min="0"
                        className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-dark-light mb-2">Stock Mínimo</label>
                      <input type="number" name="min_stock" value={formData.min_stock} onChange={onChange} min="0"
                        className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
                    </div>
                  </div>
                )}
              </div>

              {/* Imagen — image_url en lugar de imagen_url */}
              <div>
                <label className="block text-sm font-semibold text-dark-light mb-2">Imagen</label>
                {formData.image_url && (
                  <img src={formData.image_url} alt="Preview" className="w-full h-40 object-cover rounded-lg mb-2" />
                )}
                <label className="flex items-center justify-center w-full px-4 py-3 border-2 border-dashed border-primary-500 rounded-xl cursor-pointer hover:bg-primary-50 transition">
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" disabled={uploadingImage} />
                  {uploadingImage
                    ? <><Loader2 className="h-5 w-5 mr-2 animate-spin text-primary-500" /><span className="font-semibold text-primary-600">Subiendo...</span></>
                    : <><Upload className="h-5 w-5 mr-2 text-primary-500" /><span className="font-semibold text-primary-600">Subir Imagen</span></>
                  }
                </label>
              </div>

              <div className="flex space-x-4 pt-4">
                <button type="button" onClick={cerrarModal} className="flex-1 px-6 py-3 border-2 border-secondary-300 text-dark-DEFAULT font-bold rounded-xl hover:bg-secondary-100 transition">
                  Cancelar
                </button>
                <button type="submit" className="flex-1 px-6 py-3 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold rounded-xl transition flex items-center justify-center space-x-2">
                  <Save className="h-5 w-5" /><span>{productoEditando ? 'Actualizar' : 'Crear'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
