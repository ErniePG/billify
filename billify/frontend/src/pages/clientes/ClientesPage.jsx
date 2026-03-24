import { useEffect, useState } from 'react'
import {
  Building2,
  CreditCard,
  Edit,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'

import ClienteModal from '../../components/clientes/ClienteModal'
import { clientesApi, empresasApi } from '../../hooks/useApi'
import { useAuthStore } from '../../store/authStore'

export default function ClientesPage() {
  const { user } = useAuthStore()

  const [empresas, setEmpresas] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [clientes, setClientes] = useState([])
  const [stats, setStats] = useState({ total: 0, individuals: 0, companies: 0 })
  const [isLoading, setIsLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedCliente, setSelectedCliente] = useState(null)

  useEffect(() => {
    const fetchEmpresas = async () => {
      try {
        const result = await empresasApi.getAll()
        if (result.success && result.data?.length > 0) {
          setEmpresas(result.data)
          const defaultId = user?.company_id || result.data[0].id
          setSelectedCompanyId(defaultId)
        }
      } catch (error) {
        toast.error('Error al cargar empresas')
      }
    }
    fetchEmpresas()
  }, [user])

  useEffect(() => {
    if (selectedCompanyId) fetchClientes()
  }, [selectedCompanyId])

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (selectedCompanyId) fetchClientes()
    }, 400)
    return () => clearTimeout(timeout)
  }, [searchTerm])

  const fetchClientes = async () => {
    if (!selectedCompanyId) return
    setIsLoading(true)
    try {
      const result = await clientesApi.getAll(selectedCompanyId, {
        search: searchTerm || undefined,
      })
      if (result.success) {
        setClientes(result.data || [])
        if (result.stats) setStats(result.stats)
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      toast.error('Error al cargar clientes')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreate = () => {
    setSelectedCliente(null)
    setIsModalOpen(true)
  }

  const handleEdit = (cliente) => {
    setSelectedCliente(cliente)
    setIsModalOpen(true)
  }

  const handleDelete = async (clienteId) => {
    if (!confirm('¿Seguro de desactivar este cliente?')) return
    try {
      const result = await clientesApi.delete(clienteId)
      if (result.success) {
        toast.success('Cliente desactivado')
        fetchClientes()
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      toast.error(error.message)
    }
  }

  const handleModalSuccess = () => {
    setIsModalOpen(false)
    setSelectedCliente(null)
    fetchClientes()
  }

  const statCards = [
    { label: 'Total Clientes', value: stats.total, color: 'bg-primary-500', icon: Users },
    { label: 'Personas', value: stats.individuals, color: 'bg-accent-light', icon: UserCheck },
    { label: 'Empresas', value: stats.companies, color: 'bg-dark-light', icon: CreditCard },
    { label: 'Activos', value: stats.total, color: 'bg-green-500', icon: Users },
  ]

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="pt-4 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Clientes</h1>
            <p className="text-dark-light mt-2">Administra tu cartera de clientes</p>
          </div>
          <button
            onClick={handleCreate}
            disabled={!selectedCompanyId}
            className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            <Plus className="h-5 w-5" />
            <span>Nuevo Cliente</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4">
        <div className="flex items-center space-x-3">
          <Building2 className="h-5 w-5 text-primary-500 flex-shrink-0" />
          <label className="text-sm font-semibold text-dark-light whitespace-nowrap">Empresa:</label>
          <select
            value={selectedCompanyId || ''}
            onChange={(e) => setSelectedCompanyId(Number(e.target.value))}
            className="flex-1 px-3 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 font-semibold text-dark-DEFAULT"
          >
            {empresas.length === 0 && <option value="">Cargando empresas...</option>}
            {empresas.map((empresa) => (
              <option key={empresa.id} value={empresa.id}>{empresa.legal_name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, idx) => (
          <div key={idx} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4">
            <div className={`${stat.color} p-3 rounded-xl`}>
              <stat.icon className="h-6 w-6 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-dark-light">{stat.label}</p>
              <p className="text-xl font-bold text-dark-DEFAULT">{stat.value}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-dark-light" />
          <input
            type="text"
            placeholder="Buscar por nombre, RNC o cedula..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-12 w-12 text-primary-500 animate-spin mb-4" />
          <p className="text-dark-light font-semibold">Cargando clientes...</p>
        </div>
      ) : clientes.length === 0 ? (
        <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12 text-center">
          <Users className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
          <p className="text-lg font-semibold text-dark-DEFAULT">
            {searchTerm ? 'Sin resultados' : 'No hay clientes registrados'}
          </p>
          {!searchTerm && (
            <button onClick={handleCreate} className="mt-4 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-6 rounded-lg transition">
              Crear primer cliente
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {clientes.map((cliente) => (
            <div key={cliente.id} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all hover:scale-105">
              <div className="flex items-start space-x-3 mb-4">
                <div className="w-12 h-12 bg-primary-500 rounded-xl flex items-center justify-center flex-shrink-0 overflow-hidden">
                  {cliente.avatar_url
                    ? <img src={cliente.avatar_url} alt={cliente.name} className="w-full h-full object-cover" />
                    : <Users className="h-6 w-6 text-dark-DEFAULT" />
                  }
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold text-dark-DEFAULT truncate">{cliente.name}</h3>
                  <p className="text-sm text-dark-light">{cliente.id_number}</p>
                </div>
              </div>

              <div className="mb-4">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border-2 ${
                  cliente.customer_type === 'empresa'
                    ? 'bg-accent-light/20 text-dark-DEFAULT border-primary-500'
                    : 'bg-secondary-200 text-dark-DEFAULT border-secondary-400'
                }`}>
                  {cliente.customer_type === 'empresa' ? 'Empresa' : 'Persona'}
                </span>
              </div>

              <div className="space-y-2 mb-4">
                {cliente.phone && (
                  <div className="flex items-center text-sm text-dark-light">
                    <Phone className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                    <span className="truncate">{cliente.phone}</span>
                  </div>
                )}
                {cliente.email && (
                  <div className="flex items-center text-sm text-dark-light">
                    <Mail className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                    <span className="truncate">{cliente.email}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-2 pt-4 border-t-2 border-primary-500/20">
                <button
                  onClick={() => handleEdit(cliente)}
                  className="flex-1 p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1"
                >
                  <Edit className="h-4 w-4" />
                  <span className="text-sm">Editar</span>
                </button>
                <button
                  onClick={() => handleDelete(cliente.id)}
                  className="p-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <ClienteModal
          cliente={selectedCliente}
          companyId={selectedCompanyId}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedCliente(null)
          }}
          onSuccess={handleModalSuccess}
        />
      )}
    </div>
  )
}
