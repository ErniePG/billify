import { useState, useEffect } from 'react'
import { X, Plus, Edit2, Trash2, Building2, MapPin, Phone, Mail, FileText, Save, Star } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../store/authStore'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function SucursalesModal({ empresa, onClose }) {
  const [sucursales, setSucursales] = useState([])
  const [stats, setStats] = useState({ total: 0, active: 0, main: 0 })
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingSucursal, setEditingSucursal] = useState(null)
  const { getToken } = useAuthStore()

  // FormData con los nuevos nombres de columna
  const emptyForm = {
    name: '',
    code: '',
    address: '',
    phone: '',
    email: '',
    ncf_series: '',
    warehouse: '',
    is_main: false,
    is_active: true
  }
  const [formData, setFormData] = useState(emptyForm)

  useEffect(() => { fetchSucursales() }, [empresa.id])

  const fetchSucursales = async () => {
    setLoading(true)
    try {
      const token = getToken()
      // Nuevo endpoint: /branches con company_id
      const response = await fetch(`${API_URL}/branches?company_id=${empresa.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      if (!response.ok) throw new Error('Error al cargar sucursales')

      const data = await response.json()
      if (data.success) {
        setSucursales(data.data || [])
        // Stats calculados desde los nuevos nombres: is_active, is_main
        const all = data.data || []
        setStats({
          total: all.length,
          active: all.filter(s => s.is_active).length,
          main: all.filter(s => s.is_main).length
        })
      } else {
        throw new Error(data.error)
      }
    } catch (error) {
      toast.error('Error al cargar sucursales')
    } finally { setLoading(false) }
  }

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      const token = getToken()
      // Nuevos endpoints: /branches (POST) o /branches/:id (PUT)
      const url = editingSucursal
        ? `${API_URL}/branches/${editingSucursal.id}`
        : `${API_URL}/branches`
      const method = editingSucursal ? 'PUT' : 'POST'

      // company_id en lugar de empresa_id
      const payload = { ...formData, company_id: empresa.id }

      const response = await fetch(url, {
        method,
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await response.json()

      if (!response.ok || !data.success) throw new Error(data.error || 'Error al guardar sucursal')

      toast.success(editingSucursal ? 'Sucursal actualizada' : 'Sucursal creada')
      fetchSucursales()
      resetForm()
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleEdit = (sucursal) => {
    setEditingSucursal(sucursal)
    // Mapear desde los nuevos nombres de columna
    setFormData({
      name: sucursal.name || '',
      code: sucursal.code || '',
      address: sucursal.address || '',
      phone: sucursal.phone || '',
      email: sucursal.email || '',
      ncf_series: sucursal.ncf_series || '',
      warehouse: sucursal.warehouse || '',
      is_main: sucursal.is_main || false,
      is_active: sucursal.is_active !== false
    })
    setShowForm(true)
  }

  const handleDelete = async (sucursalId) => {
    if (!confirm('¿Estás seguro de desactivar esta sucursal?')) return
    try {
      const token = getToken()
      // Nuevo endpoint: /branches/:id
      const response = await fetch(`${API_URL}/branches/${sucursalId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error)
      toast.success('Sucursal desactivada')
      fetchSucursales()
    } catch (error) { toast.error(error.message) }
  }

  const resetForm = () => { setFormData(emptyForm); setEditingSucursal(null); setShowForm(false) }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-500 to-secondary-500 p-6 text-dark-DEFAULT">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold mb-1">Gestionar Sucursales</h2>
              {/* legal_name en lugar de razon_social */}
              <p className="text-dark-light">{empresa.legal_name}</p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-white/20 rounded-lg transition">
              <X className="h-6 w-6" />
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 mt-6">
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
              <div className="text-sm opacity-90 mb-1">Total</div>
              <div className="text-3xl font-bold">{stats.total}</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
              <div className="text-sm opacity-90 mb-1">Activas</div>
              <div className="text-3xl font-bold">{stats.active}</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-lg p-4">
              <div className="text-sm opacity-90 mb-1">Principal</div>
              <div className="text-3xl font-bold">{stats.main}</div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 280px)' }}>
          {!showForm ? (
            <>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-semibold text-dark-DEFAULT">Sucursales ({sucursales.length})</h3>
                <button onClick={() => setShowForm(true)}
                  className="flex items-center space-x-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT px-4 py-2 rounded-lg font-semibold transition">
                  <Plus className="h-5 w-5" /><span>Nueva Sucursal</span>
                </button>
              </div>

              {loading ? (
                <div className="text-center py-12">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-500 border-r-transparent"></div>
                  <p className="mt-4 text-dark-light">Cargando sucursales...</p>
                </div>
              ) : sucursales.length === 0 ? (
                <div className="text-center py-12">
                  <Building2 className="h-16 w-16 text-dark-light mx-auto mb-4" />
                  <p className="text-dark-light">No hay sucursales registradas</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  {sucursales.map((sucursal) => (
                    <div key={sucursal.id}
                      className={`border-2 rounded-xl p-4 transition ${sucursal.is_active ? 'border-secondary-300 bg-white hover:border-primary-500' : 'border-gray-300 bg-gray-50 opacity-60'}`}>
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-2">
                            {/* name en lugar de nombre */}
                            <h4 className="font-bold text-dark-DEFAULT text-lg">{sucursal.name}</h4>
                            {/* is_main en lugar de is_principal */}
                            {sucursal.is_main && (
                              <span className="flex items-center space-x-1 bg-primary-500 text-dark-DEFAULT text-xs px-2 py-1 rounded-full font-semibold">
                                <Star className="h-3 w-3 fill-current" /><span>Principal</span>
                              </span>
                            )}
                            {!sucursal.is_active && (
                              <span className="bg-red-100 text-red-600 text-xs px-2 py-1 rounded-full font-semibold">Inactiva</span>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-4 text-sm">
                            {/* code en lugar de codigo */}
                            {sucursal.code && (
                              <div className="flex items-center space-x-2 text-dark-light">
                                <FileText className="h-4 w-4" />
                                <span>Código: <strong>{sucursal.code}</strong></span>
                              </div>
                            )}
                            {/* ncf_series en lugar de serie_ncf */}
                            {sucursal.ncf_series && (
                              <div className="flex items-center space-x-2 text-dark-light">
                                <FileText className="h-4 w-4" />
                                <span>Serie NCF: <strong>{sucursal.ncf_series}</strong></span>
                              </div>
                            )}
                            {/* address en lugar de direccion */}
                            {sucursal.address && (
                              <div className="flex items-center space-x-2 text-dark-light col-span-2">
                                <MapPin className="h-4 w-4" /><span>{sucursal.address}</span>
                              </div>
                            )}
                            {/* phone en lugar de telefono */}
                            {sucursal.phone && (
                              <div className="flex items-center space-x-2 text-dark-light">
                                <Phone className="h-4 w-4" /><span>{sucursal.phone}</span>
                              </div>
                            )}
                            {sucursal.email && (
                              <div className="flex items-center space-x-2 text-dark-light">
                                <Mail className="h-4 w-4" /><span>{sucursal.email}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex space-x-2 ml-4">
                          <button onClick={() => handleEdit(sucursal)}
                            className="p-2 hover:bg-primary-100 rounded-lg transition" title="Editar">
                            <Edit2 className="h-5 w-5 text-primary-600" />
                          </button>
                          {/* is_main en lugar de is_principal */}
                          {!sucursal.is_main && (
                            <button onClick={() => handleDelete(sucursal.id)}
                              className="p-2 hover:bg-red-100 rounded-lg transition" title="Desactivar">
                              <Trash2 className="h-5 w-5 text-red-600" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-lg font-semibold text-dark-DEFAULT">
                  {editingSucursal ? 'Editar Sucursal' : 'Nueva Sucursal'}
                </h3>
                <button onClick={resetForm} className="text-dark-light hover:text-dark-DEFAULT">
                  <X className="h-6 w-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* name / code en lugar de nombre / codigo */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">
                      Nombre <span className="text-red-500">*</span>
                    </label>
                    <input type="text" name="name" value={formData.name} onChange={handleInputChange}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" required />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">Código</label>
                    <input type="text" name="code" value={formData.code} onChange={handleInputChange}
                      placeholder="Ej: SUC01"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                  </div>
                </div>

                {/* address en lugar de direccion */}
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Dirección</label>
                  <textarea name="address" value={formData.address} onChange={handleInputChange} rows={2}
                    className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                </div>

                {/* phone / email en lugar de telefono / email */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">Teléfono</label>
                    <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange}
                      placeholder="809-XXX-XXXX"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">Email</label>
                    <input type="email" name="email" value={formData.email} onChange={handleInputChange}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                  </div>
                </div>

                {/* ncf_series / warehouse en lugar de serie_ncf / almacen */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">Serie NCF</label>
                    <input type="text" name="ncf_series" value={formData.ncf_series} onChange={handleInputChange}
                      placeholder="Ej: B01" maxLength={10}
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-dark-light mb-2">Almacén</label>
                    <input type="text" name="warehouse" value={formData.warehouse} onChange={handleInputChange}
                      placeholder="Ej: ALM01"
                      className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500" />
                  </div>
                </div>

                {/* is_main en lugar de is_principal */}
                <div className="flex space-x-6">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input type="checkbox" name="is_main" checked={formData.is_main} onChange={handleInputChange}
                      className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                    <span className="text-sm font-semibold text-dark-light">Sucursal Principal</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleInputChange}
                      className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500" />
                    <span className="text-sm font-semibold text-dark-light">Activa</span>
                  </label>
                </div>

                <div className="flex justify-end space-x-4 pt-4 border-t-2 border-secondary-200">
                  <button type="button" onClick={resetForm}
                    className="px-6 py-2 border-2 border-secondary-300 text-dark-light rounded-lg font-semibold hover:bg-secondary-100 transition">
                    Cancelar
                  </button>
                  <button type="submit"
                    className="flex items-center space-x-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT px-6 py-2 rounded-lg font-semibold transition">
                    <Save className="h-5 w-5" />
                    <span>{editingSucursal ? 'Actualizar' : 'Guardar'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}