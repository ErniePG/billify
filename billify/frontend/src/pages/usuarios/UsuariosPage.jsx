import { useState, useEffect } from 'react'
import { 
  Users, Search, Shield, Eye,
  CheckCircle, XCircle, Loader2,
  UserCog, Mail, Phone, Calendar
} from 'lucide-react'
import toast from 'react-hot-toast'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function UsuariosPage() {
  const [usuarios, setUsuarios] = useState([])
  const [roles, setRoles] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [selectedUsuario, setSelectedUsuario] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  useEffect(() => { cargarDatos() }, [])

  const cargarDatos = async () => {
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      // Nuevos endpoints: /users y /roles
      const [usuariosRes, rolesRes] = await Promise.all([
        fetch(`${API_URL}/users`, { headers: { 'Authorization': `Bearer ${token}` } }),
        fetch(`${API_URL}/roles`, { headers: { 'Authorization': `Bearer ${token}` } })
      ])
      const usuariosData = await usuariosRes.json()
      const rolesData = await rolesRes.json()
      if (usuariosData.success) setUsuarios(usuariosData.data)
      if (rolesData.success) setRoles(rolesData.data)
    } catch (error) {
      toast.error('Error al cargar datos')
    } finally { setIsLoading(false) }
  }

  const asignarRol = async (userId, rolId) => {
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /users/:id/role
      const response = await fetch(`${API_URL}/users/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ rol_id: rolId })
      })
      const result = await response.json()
      if (result.success) { toast.success('Rol asignado exitosamente'); cargarDatos() }
      else throw new Error(result.error)
    } catch (error) { toast.error('Error al asignar rol') }
  }

  const toggleUsuario = async (userId) => {
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /users/:id/toggle
      const response = await fetch(`${API_URL}/users/${userId}/toggle`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await response.json()
      if (result.success) { toast.success(result.message); cargarDatos() }
      else throw new Error(result.error)
    } catch (error) { toast.error('Error al cambiar estado') }
  }

  const verDetalles = (usuario) => { setSelectedUsuario(usuario); setIsModalOpen(true) }

  const usuariosFiltrados = usuarios.filter(u =>
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.first_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.last_name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const stats = [
    { label: 'Total Usuarios', value: usuarios.length, color: 'bg-primary-500', icon: Users },
    { label: 'Activos', value: usuarios.filter(u => u.is_active).length, color: 'bg-green-500', icon: CheckCircle },
    { label: 'Inactivos', value: usuarios.filter(u => !u.is_active).length, color: 'bg-red-500', icon: XCircle },
    // roles.name en lugar de roles.nombre después de la migración
    { label: 'Administradores', value: usuarios.filter(u => u.role?.name === 'admin').length, color: 'bg-dark-light', icon: Shield },
  ]

  const getRolBadge = (rolName) => {
    const colors = {
      admin: 'bg-purple-100 text-purple-800 border-purple-300',
      contador: 'bg-blue-100 text-blue-800 border-blue-300',
      cajero: 'bg-green-100 text-green-800 border-green-300',
      vendedor: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      usuario: 'bg-gray-100 text-gray-800 border-gray-300',
    }
    return colors[rolName] || 'bg-gray-100 text-gray-800 border-gray-300'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Gestión de Usuarios</h1>
          <p className="text-dark-light mt-2">Administra usuarios y asigna roles</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
            <div className={`${stat.color} p-3 rounded-xl`}>
              <stat.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-dark-light">{stat.label}</p>
              <p className="text-2xl font-bold text-dark-DEFAULT">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Búsqueda */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
          <input type="text" placeholder="Buscar por nombre o email..."
            value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500" />
        </div>
      </div>

      {/* Loading */}
      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-12 w-12 text-primary-500 animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {usuariosFiltrados.length === 0 ? (
            <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
              <Users className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
              <p className="text-dark-light text-lg">No se encontraron usuarios</p>
            </div>
          ) : (
            usuariosFiltrados.map((usuario) => (
              <div key={usuario.id} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all">
                <div className="flex flex-col lg:flex-row items-start justify-between gap-4">
                  <div className="flex items-start space-x-4 flex-1">
                    <div className={`w-14 h-14 ${usuario.is_active ? 'bg-primary-500' : 'bg-secondary-400'} rounded-xl flex items-center justify-center flex-shrink-0`}>
                      {usuario.avatar_url
                        ? <img src={usuario.avatar_url} alt="avatar" className="w-full h-full object-cover rounded-xl" />
                        : <span className="text-white font-bold text-xl">{(usuario.first_name?.[0] || usuario.email?.[0] || '?').toUpperCase()}</span>
                      }
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-dark-DEFAULT">
                          {usuario.first_name && usuario.last_name
                            ? `${usuario.first_name} ${usuario.last_name}`
                            : usuario.email}
                        </h3>

                        {/* roles.name en lugar de roles.nombre */}
                        {usuario.role?.name && (
                          <span className={`px-3 py-1 rounded-full text-xs font-bold border-2 ${getRolBadge(usuario.role.name)}`}>
                            {usuario.role.name.toUpperCase()}
                          </span>
                        )}

                        {usuario.is_super_admin && (
                          <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border-2 border-red-300 flex items-center space-x-1">
                            <Shield className="h-3 w-3" /><span>SUPER ADMIN</span>
                          </span>
                        )}

                        {usuario.is_active ? (
                          <span className="px-2 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border border-green-300 flex items-center space-x-1">
                            <CheckCircle className="h-3 w-3" /><span>Activo</span>
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300 flex items-center space-x-1">
                            <XCircle className="h-3 w-3" /><span>Inactivo</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        <div className="flex items-center text-sm text-dark-light">
                          <Mail className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                          <span className="truncate">{usuario.email}</span>
                        </div>
                        {usuario.phone && (
                          <div className="flex items-center text-sm text-dark-light">
                            <Phone className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                            <span>{usuario.phone}</span>
                          </div>
                        )}
                        {usuario.created_at && (
                          <div className="flex items-center text-sm text-dark-light">
                            <Calendar className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                            <span>Desde {new Date(usuario.created_at).toLocaleDateString('es-DO')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-col gap-3 w-full lg:w-64">
                    {/* Selector de rol — roles.name en lugar de roles.nombre */}
                    {!usuario.is_super_admin && (
                      <div>
                        <label className="block text-xs font-semibold text-dark-light mb-1">Asignar Rol</label>
                        <select
                          value={usuario.rol_id || ''}
                          onChange={(e) => asignarRol(usuario.id, e.target.value)}
                          className="w-full px-3 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-sm"
                        >
                          <option value="">Sin rol</option>
                          {/* roles.name en lugar de roles.nombre */}
                          {roles.map(rol => (
                            <option key={rol.id} value={rol.id}>{rol.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex gap-2">
                      <button onClick={() => verDetalles(usuario)}
                        className="flex-1 p-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1">
                        <Eye className="h-4 w-4" /><span className="text-sm">Ver</span>
                      </button>

                      {!usuario.is_super_admin && (
                        <button onClick={() => toggleUsuario(usuario.id)}
                          className={`flex-1 p-2 ${usuario.is_active ? 'bg-red-500 hover:bg-red-600 text-white' : 'bg-green-500 hover:bg-green-600 text-white'} font-semibold rounded-lg transition flex items-center justify-center space-x-1`}>
                          {usuario.is_active ? <XCircle className="h-4 w-4" /> : <CheckCircle className="h-4 w-4" />}
                          <span className="text-sm">{usuario.is_active ? 'Desactivar' : 'Activar'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Modal de detalles */}
      {isModalOpen && selectedUsuario && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border-4 border-primary-500">
            <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-dark-DEFAULT">Detalle de Usuario</h2>
              <button onClick={() => { setIsModalOpen(false); setSelectedUsuario(null) }}
                className="text-dark-DEFAULT hover:bg-dark-DEFAULT/10 p-2 rounded-lg transition">
                <XCircle className="h-6 w-6" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex items-center space-x-4 mb-6">
                <div className="w-20 h-20 bg-primary-500 rounded-full flex items-center justify-center">
                  {selectedUsuario.avatar_url
                    ? <img src={selectedUsuario.avatar_url} alt="avatar" className="w-full h-full rounded-full object-cover" />
                    : <span className="text-white font-bold text-3xl">{(selectedUsuario.first_name?.[0] || selectedUsuario.email?.[0] || '?').toUpperCase()}</span>
                  }
                </div>
                <div>
                  <h3 className="text-xl font-bold text-dark-DEFAULT">
                    {selectedUsuario.first_name && selectedUsuario.last_name
                      ? `${selectedUsuario.first_name} ${selectedUsuario.last_name}`
                      : 'Sin nombre'
                    }
                  </h3>
                  <p className="text-dark-light">{selectedUsuario.email}</p>
                </div>
              </div>

              {[
                { label: 'Email', value: selectedUsuario.email },
                { label: 'Teléfono', value: selectedUsuario.phone || 'No registrado' },
                // role.name en lugar de roles.nombre
                { label: 'Rol', value: selectedUsuario.role?.name || 'Sin rol' },
                { label: 'Super Admin', value: selectedUsuario.is_super_admin ? 'Sí' : 'No' },
                { label: 'Estado', value: selectedUsuario.is_active ? 'Activo' : 'Inactivo' },
                { label: 'Registro', value: selectedUsuario.created_at ? new Date(selectedUsuario.created_at).toLocaleDateString('es-DO') : '-' },
                { label: 'Último acceso', value: selectedUsuario.last_login ? new Date(selectedUsuario.last_login).toLocaleDateString('es-DO') : 'Nunca' },
              ].map((item, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-secondary-200">
                  <span className="text-sm font-semibold text-dark-light">{item.label}</span>
                  <span className="text-sm font-bold text-dark-DEFAULT">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}