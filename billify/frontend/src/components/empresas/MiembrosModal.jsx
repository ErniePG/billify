import { useCallback, useEffect, useState } from 'react'
import { X, UserPlus, Trash2, Shield, Mail, Loader2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { getEmailValidationMessage } from '../../utils/validators'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export default function MiembrosModal({ isOpen, onClose, empresa }) {
  const [miembros, setMiembros] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [emailInvitar, setEmailInvitar] = useState('')
  const [inviteEmailError, setInviteEmailError] = useState('')
  const [rolInvitar, setRolInvitar] = useState('empleado')

  const cargarMiembros = useCallback(async () => {
    if (!empresa?.id) return

    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /companies/:id/members
      const response = await fetch(`${API_URL}/companies/${empresa.id}/members`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await response.json()
      if (result.success) setMiembros(result.data)
      else throw new Error(result.error)
    } catch (error) {
      toast.error('Error al cargar miembros')
    } finally { setIsLoading(false) }
  }, [empresa?.id])

  useEffect(() => {
    if (isOpen && empresa?.id) {
      void cargarMiembros()
    }
  }, [cargarMiembros, empresa?.id, isOpen])

  const invitarMiembro = async (e) => {
    e.preventDefault()
    if (!emailInvitar) { toast.error('Ingresa un email'); return }
    const emailError = getEmailValidationMessage(emailInvitar)
    if (emailError) {
      setInviteEmailError(emailError)
      toast.error(emailError)
      return
    }

    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /companies/:id/members/invite
      const response = await fetch(`${API_URL}/companies/${empresa.id}/members/invite`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        // company_role en lugar de rol_empresa
        body: JSON.stringify({ user_email: emailInvitar, company_role: rolInvitar })
      })
      const result = await response.json()
      if (result.success) {
        toast.success('Usuario agregado exitosamente')
        setEmailInvitar('')
        setInviteEmailError('')
        setRolInvitar('empleado')
        cargarMiembros()
      } else throw new Error(result.error)
    } catch (error) {
      toast.error(error.message || 'Error al invitar usuario')
    }
  }

  const cambiarRol = async (userId, nuevoRol) => {
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /companies/:id/members/:userId/role
      const response = await fetch(`${API_URL}/companies/${empresa.id}/members/${userId}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        // company_role en lugar de rol_empresa
        body: JSON.stringify({ company_role: nuevoRol })
      })
      const result = await response.json()
      if (result.success) { toast.success('Rol actualizado'); cargarMiembros() }
      else throw new Error(result.error)
    } catch (error) { toast.error(error.message) }
  }

  const eliminarMiembro = async (userId) => {
    if (!confirm('Seguro de eliminar este miembro?')) return
    try {
      const token = localStorage.getItem('token')
      // Nuevo endpoint: /companies/:id/members/:userId
      const response = await fetch(`${API_URL}/companies/${empresa.id}/members/${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await response.json()
      if (result.success) { toast.success('Miembro eliminado'); cargarMiembros() }
      else throw new Error(result.error)
    } catch (error) { toast.error(error.message) }
  }

  const getRolBadge = (rol) => {
    const colors = {
      owner: 'bg-purple-100 text-purple-800 border-purple-300',
      admin: 'bg-blue-100 text-blue-800 border-blue-300',
      contador: 'bg-green-100 text-green-800 border-green-300',
      cajero: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      vendedor: 'bg-orange-100 text-orange-800 border-orange-300',
      empleado: 'bg-gray-100 text-gray-800 border-gray-300',
    }
    return colors[rol] || 'bg-gray-100 text-gray-800'
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full border-4 border-primary-500 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-dark-DEFAULT">Gestionar Equipo</h2>
              {/* legal_name en lugar de razon_social */}
              <p className="text-dark-DEFAULT/80">{empresa?.legal_name}</p>
            </div>
            <button onClick={onClose} className="text-dark-DEFAULT hover:bg-dark-DEFAULT/10 p-2 rounded-lg transition">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Formulario invitar */}
        <div className="p-6 border-b-2 border-primary-500/20">
          <h3 className="text-lg font-bold text-dark-DEFAULT mb-4 flex items-center">
            <UserPlus className="h-5 w-5 mr-2 text-primary-500" />
            Invitar Usuario
          </h3>
          <form onSubmit={invitarMiembro} className="flex gap-3">
            <div className="flex-1">
              <input type="text" placeholder="Email del usuario..."
                value={emailInvitar}
                onChange={(e) => {
                  setEmailInvitar(e.target.value)
                  if (inviteEmailError) setInviteEmailError('')
                }}
                inputMode="email"
                autoCapitalize="none"
                autoCorrect="off"
                autoComplete="email"
                spellCheck={false}
                className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${inviteEmailError ? 'border-red-500' : 'border-secondary-300'}`} />
              {inviteEmailError ? <p className="mt-1 text-sm font-semibold text-red-600">{inviteEmailError}</p> : null}
            </div>
            <select value={rolInvitar} onChange={(e) => setRolInvitar(e.target.value)}
              className="px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold">
              <option value="empleado">Empleado</option>
              <option value="vendedor">Vendedor</option>
              <option value="cajero">Cajero</option>
              <option value="contador">Contador</option>
              <option value="admin">Admin</option>
            </select>
            <button type="submit" className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold px-6 py-3 rounded-xl transition">
              Invitar
            </button>
          </form>
        </div>

        {/* Lista de miembros */}
        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 text-primary-500 animate-spin" />
            </div>
          ) : miembros.length === 0 ? (
            <div className="text-center py-12">
              <Shield className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
              <p className="text-dark-light">No hay miembros en esta empresa</p>
            </div>
          ) : (
            <div className="space-y-3">
              {miembros.map((miembro) => (
                <div key={miembro.user_id} className="flex items-center justify-between p-4 bg-gradient-to-r from-primary-50 to-white rounded-xl border-2 border-primary-200">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-primary-500 rounded-full flex items-center justify-center">
                      <span className="text-dark-DEFAULT font-bold">
                        {miembro.users?.first_name?.[0]?.toUpperCase() || miembro.users?.email[0].toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-dark-DEFAULT">
                        {miembro.users?.first_name || 'Sin nombre'} {miembro.users?.last_name || ''}
                      </p>
                      <div className="flex items-center space-x-2 text-sm text-dark-light">
                        <Mail className="h-3 w-3" />
                        <span>{miembro.users?.email}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-3">
                    {miembro.is_owner ? (
                      <span className={`inline-flex items-center px-4 py-2 rounded-full text-xs font-bold border-2 ${getRolBadge('owner')}`}>
                        <Shield className="h-3 w-3 mr-1" />PROPIETARIO
                      </span>
                    ) : (
                      <>
                        {/* company_role en lugar de rol_empresa */}
                        <select value={miembro.company_role} onChange={(e) => cambiarRol(miembro.user_id, e.target.value)}
                          className="px-3 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-sm">
                          <option value="empleado">Empleado</option>
                          <option value="vendedor">Vendedor</option>
                          <option value="cajero">Cajero</option>
                          <option value="contador">Contador</option>
                          <option value="admin">Admin</option>
                        </select>
                        <button onClick={() => eliminarMiembro(miembro.user_id)}
                          className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t-2 border-primary-500/20 bg-primary-50">
          <p className="text-sm text-dark-light text-center">{miembros.length} miembro(s) en el equipo</p>
        </div>
      </div>
    </div>
  )
}
