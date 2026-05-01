import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Plus, 
  Search, 
  Building2, 
  Edit,
  Trash2,
  MapPin,
  Phone,
  Mail,
  FileText,
  CheckCircle,
  XCircle,
  Loader2,
  Users,
  Store
} from 'lucide-react'
import toast from 'react-hot-toast'
import EmpresaModal from '../../components/empresas/EmpresaModal'
import MiembrosModal from '../../components/empresas/MiembrosModal'
import SucursalesModal from '../../components/empresas/SucursalesModal'
import { API_URL } from '../../config/api'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import { getCompanyAccess, resolveCompanyRole } from '../../utils/companyPermissions'
import { formatCompanyRole } from '../../utils/formatters'

export default function EmpresasPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    activeCompanyId,
    isSuperAdmin,
    refreshCompanies,
    setActiveCompanyId,
  } = useCompanyScope()
  const [empresas, setEmpresas] = useState([])
  const [searchTerm, setSearchTerm] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedEmpresa, setSelectedEmpresa] = useState(null)
  const [isMiembrosModalOpen, setIsMiembrosModalOpen] = useState(false)
  const [empresaSeleccionada, setEmpresaSeleccionada] = useState(null)
  const [isSucursalesModalOpen, setIsSucursalesModalOpen] = useState(false)
  const [empresaParaSucursales, setEmpresaParaSucursales] = useState(null)

  // Cargar empresas desde el nuevo endpoint /companies
  const fetchEmpresas = async () => {
    setIsLoading(true)
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL}/companies`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await response.json()
      if (result.success) {
        setEmpresas(result.data || [])
      } else {
        throw new Error(result.error || 'Error al cargar empresas')
      }
    } catch (error) {
      console.error('Error fetching empresas:', error)
      toast.error('Error al cargar empresas')
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => { fetchEmpresas() }, [])

  useEffect(() => {
    if (!location.state?.openCreateCompany) return

    setSelectedEmpresa(null)
    setIsModalOpen(true)
    navigate(location.pathname, { replace: true, state: {} })
  }, [location.pathname, location.state, navigate])

  const handleDelete = async (empresaId) => {
    if (!confirm('¿Estás seguro de desactivar esta empresa?')) return
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`${API_URL}/companies/${empresaId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
      const result = await response.json()
      if (result.success) {
        toast.success('Empresa desactivada exitosamente')
        fetchEmpresas()
        refreshCompanies()
      } else {
        throw new Error(result.error)
      }
    } catch (error) {
      toast.error('Error al desactivar empresa')
    }
  }

  const handleCreate = () => { setSelectedEmpresa(null); setIsModalOpen(true) }
  const handleEdit = (empresa) => { setSelectedEmpresa(empresa); setIsModalOpen(true) }
  const handleGestionarMiembros = (empresa) => { setEmpresaSeleccionada(empresa); setIsMiembrosModalOpen(true) }
  const handleGestionarSucursales = (empresa) => { setEmpresaParaSucursales(empresa); setIsSucursalesModalOpen(true) }
  const getEmpresaAccess = (empresa) =>
    getCompanyAccess(resolveCompanyRole(empresa, isSuperAdmin), { isSuperAdmin })

  // Filtrar usando los nuevos nombres de columnas (legal_name, trade_name)
  const filteredEmpresas = empresas.filter(empresa =>
    empresa.legal_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    empresa.rnc?.includes(searchTerm) ||
    empresa.trade_name?.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Stats usando nuevos nombres de columnas
  const stats = [
    { label: 'Empresas Activas', value: empresas.filter(e => e.is_active).length, color: 'bg-primary-500', icon: Building2 },
    { label: 'Total Sucursales', value: empresas.reduce((sum, e) => sum + (parseInt(e.branches_count) || 0), 0), color: 'bg-accent-light', icon: MapPin },
    { label: 'Régimen Normal', value: empresas.filter(e => e.tax_regime === 'Normal').length, color: 'bg-dark-light', icon: FileText },
    { label: 'Inactivas', value: empresas.filter(e => !e.is_active).length, color: 'bg-red-500', icon: XCircle },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-dark-DEFAULT">Empresas</h1>
            <p className="text-dark-light mt-2">Administra las empresas (multi-tenant)</p>
          </div>
          <button onClick={handleCreate} className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 shadow-lg">
            <Plus className="h-5 w-5" />
            <span>Nueva Empresa</span>
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <div key={idx} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-4 flex items-center space-x-4 hover:shadow-lg transition-shadow">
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
          <input
            type="text"
            placeholder="Buscar por razón social o RNC..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        {searchTerm && <p className="mt-2 text-sm text-dark-light">{filteredEmpresas.length} resultado(s)</p>}
      </div>

      {/* Loading */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20">
          <Loader2 className="h-12 w-12 text-primary-500 animate-spin mb-4" />
          <p className="text-dark-light font-semibold">Cargando empresas...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredEmpresas.length === 0 ? (
            <div className="text-center py-12">
              <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-12">
                <Building2 className="h-16 w-16 mx-auto mb-4 text-dark-light opacity-50" />
                {searchTerm ? (
                  <p className="text-lg font-semibold text-dark-DEFAULT">No se encontraron resultados</p>
                ) : (
                  <>
                    <p className="text-lg font-semibold text-dark-DEFAULT">No hay empresas registradas</p>
                    <button onClick={handleCreate} className="mt-4 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-6 rounded-lg transition">
                      Crear primera empresa
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            filteredEmpresas.map((empresa) => {
              const access = getEmpresaAccess(empresa)
              const canManageCompany = access.can('manage_company')
              const canManageMembers = access.can('manage_members')
              const canManageBranches = access.can('manage_branches')
              const canDeleteCompany = Boolean(empresa.is_owner || isSuperAdmin)

              return (
              <div key={empresa.id} className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6 hover:shadow-xl transition-all">
                <div className="flex flex-col lg:flex-row items-start justify-between gap-4">
                  <div className="flex items-start space-x-4 flex-1 w-full">
                    {/* Logo o ícono */}
                    <div className="flex-shrink-0">
                      {empresa.logo_url ? (
                        <img src={empresa.logo_url} alt={empresa.legal_name} className="w-16 h-16 rounded-xl object-cover border-2 border-primary-500" />
                      ) : (
                        <div className={`w-16 h-16 ${empresa.is_active ? 'bg-primary-500' : 'bg-secondary-400'} rounded-xl flex items-center justify-center`}>
                          <Building2 className={`h-8 w-8 ${empresa.is_active ? 'text-dark-DEFAULT' : 'text-white'}`} />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3 mb-2">
                        {/* legal_name en lugar de razon_social */}
                        <h3 className="text-xl font-bold text-dark-DEFAULT truncate">{empresa.legal_name}</h3>
                        {empresa.is_active ? (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-green-100 text-green-800 border-2 border-green-300 flex-shrink-0">
                            <CheckCircle className="h-3 w-3 mr-1" />Activa
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-800 border-2 border-red-300 flex-shrink-0">
                            <XCircle className="h-3 w-3 mr-1" />Inactiva
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 mb-3">
                        <span className="text-sm font-bold text-primary-600">RNC: {empresa.rnc}</span>
                        {/* trade_name en lugar de nombre_comercial */}
                        {empresa.trade_name && (
                          <><span className="text-sm text-dark-light">|</span>
                          <span className="text-sm text-dark-light">{empresa.trade_name}</span></>
                        )}
                        {/* tax_regime en lugar de regimen_fiscal */}
                        <span className={`px-2 py-1 rounded text-xs font-bold ${empresa.tax_regime === 'Normal' ? 'bg-primary-100 text-dark-DEFAULT border border-primary-500' : 'bg-secondary-200 text-dark-DEFAULT border border-secondary-400'}`}>
                          {empresa.tax_regime}
                        </span>
                        <span className="px-2 py-1 rounded text-xs font-bold bg-dark-DEFAULT text-white">
                          Mi rol: {formatCompanyRole(empresa.is_owner ? 'owner' : empresa.my_role)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {empresa.phone && (
                          <div className="flex items-center text-sm text-dark-light">
                            <Phone className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                            <span className="truncate">{empresa.phone}</span>
                          </div>
                        )}
                        {empresa.email && (
                          <div className="flex items-center text-sm text-dark-light">
                            <Mail className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                            <span className="truncate">{empresa.email}</span>
                          </div>
                        )}
                        <div className="flex items-center text-sm text-dark-light">
                          <MapPin className="h-4 w-4 mr-2 text-primary-500 flex-shrink-0" />
                          <span>{empresa.branches_count || 0} sucursales</span>
                        </div>
                      </div>

                      {/* address en lugar de direccion */}
                      {empresa.address && (
                        <div className="mt-3 flex items-start text-sm text-dark-light">
                          <MapPin className="h-4 w-4 mr-2 text-primary-500 mt-0.5 flex-shrink-0" />
                          <span className="line-clamp-2">{empresa.address}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex lg:flex-col gap-2 w-full lg:w-auto">
                    <button
                      onClick={() => setActiveCompanyId(empresa.id)}
                      className={`flex-1 lg:flex-none p-2 font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[100px] ${
                        Number(activeCompanyId) === Number(empresa.id)
                          ? 'bg-dark-DEFAULT text-white'
                          : 'bg-white border border-secondary-300 text-dark-DEFAULT hover:border-primary-500'
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                      <span className="text-sm">{Number(activeCompanyId) === Number(empresa.id) ? 'Activa' : 'Usar'}</span>
                    </button>
                    <button onClick={() => handleGestionarSucursales(empresa)} disabled={!canManageBranches} className="flex-1 lg:flex-none p-2 bg-secondary-500 hover:bg-secondary-600 text-white font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[100px] disabled:cursor-not-allowed disabled:opacity-40">
                      <Store className="h-4 w-4" /><span className="text-sm">Sucursales</span>
                    </button>
                    <button onClick={() => handleGestionarMiembros(empresa)} disabled={!canManageMembers} className="flex-1 lg:flex-none p-2 bg-accent-light hover:bg-primary-500 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[100px] disabled:cursor-not-allowed disabled:opacity-40">
                      <Users className="h-4 w-4" /><span className="text-sm">Equipo</span>
                    </button>
                    <button onClick={() => handleEdit(empresa)} disabled={!canManageCompany} className="flex-1 lg:flex-none p-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[100px] disabled:cursor-not-allowed disabled:opacity-40">
                      <Edit className="h-4 w-4" /><span className="text-sm">Editar</span>
                    </button>
                    <button onClick={() => handleDelete(empresa.id)} disabled={!empresa.is_active || !canDeleteCompany} className="flex-1 lg:flex-none p-2 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-lg transition flex items-center justify-center space-x-1 min-w-[100px] disabled:opacity-40">
                      <Trash2 className="h-4 w-4" /><span className="text-sm">Eliminar</span>
                    </button>
                  </div>
                </div>
              </div>
            )})
          )}
        </div>
      )}

      {/* Modal Empresa */}
      <EmpresaModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setSelectedEmpresa(null) }}
        empresa={selectedEmpresa}
        onSuccess={(company) => {
          fetchEmpresas()
          refreshCompanies(company?.id || null)
          if (company?.id) {
            setActiveCompanyId(company.id)
          }
          setIsModalOpen(false)
          setSelectedEmpresa(null)
        }}
      />

      {/* Modal Miembros */}
      {isMiembrosModalOpen && (
        <MiembrosModal
          isOpen={isMiembrosModalOpen}
          onClose={() => { setIsMiembrosModalOpen(false); setEmpresaSeleccionada(null) }}
          empresa={empresaSeleccionada}
        />
      )}

      {/* Modal Sucursales */}
      {isSucursalesModalOpen && empresaParaSucursales && (
        <SucursalesModal
          empresa={empresaParaSucursales}
          onClose={() => { setIsSucursalesModalOpen(false); setEmpresaParaSucursales(null); fetchEmpresas(); refreshCompanies() }}
        />
      )}
    </div>
  )
}
