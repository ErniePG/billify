import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  Building2,
  CreditCard,
  Edit,
  Loader2,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'

import ClienteModal from '../../components/clientes/ClienteModal'
import { useCompanyScope } from '../../hooks/useCompanyScope'
import EmptyState from '../../components/ui/EmptyState'
import MetricCard from '../../components/ui/MetricCard'
import PageIntro from '../../components/ui/PageIntro'
import SurfaceCard from '../../components/ui/SurfaceCard'
import { clientesApi } from '../../hooks/useApi'
import {
  invalidateCustomerWorkspace,
  useCustomersWorkspaceQuery,
} from '../../hooks/useWorkspaceQueries'
import { formatCustomerType, formatIdNumber } from '../../utils/formatters'

const EMPTY_CLIENTES = []
const EMPTY_CUSTOMER_STATS = { total: 0, individuals: 0, companies: 0 }

export default function ClientesPage() {
  const queryClient = useQueryClient()
  const {
    companies: empresas,
    activeCompanyId: selectedCompanyId,
    can,
  } = useCompanyScope()
  const navigate = useNavigate()

  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedCliente, setSelectedCliente] = useState(null)
  const canManageCustomers = can('manage_customers')
  const deferredSearchTerm = useDeferredValue(searchTerm)
  const customerFilters = useMemo(
    () => ({
      search: deferredSearchTerm.trim() || undefined,
      customer_type: filterType !== 'all' ? filterType : undefined,
    }),
    [deferredSearchTerm, filterType]
  )
  const {
    data: customersWorkspace,
    isLoading,
    isFetching,
    error,
  } = useCustomersWorkspaceQuery(selectedCompanyId, customerFilters)
  const clientes = customersWorkspace?.customers ?? EMPTY_CLIENTES
  const stats = customersWorkspace?.stats ?? EMPTY_CUSTOMER_STATS

  useEffect(() => {
    if (!error) return

    console.error('Error loading customers:', error)
    toast.error(error.message || 'Error al cargar clientes')
  }, [error])

  const handleCreate = () => {
    if (!canManageCustomers) {
      toast.error('Tu rol actual no puede gestionar clientes en esta empresa')
      return
    }
    setSelectedCliente(null)
    setIsModalOpen(true)
  }

  const handleEdit = (cliente) => {
    if (!canManageCustomers) {
      toast.error('Tu rol actual no puede editar clientes en esta empresa')
      return
    }
    setSelectedCliente(cliente)
    setIsModalOpen(true)
  }

  const handleDelete = async (clienteId) => {
    if (!canManageCustomers) {
      toast.error('Tu rol actual no puede desactivar clientes en esta empresa')
      return
    }
    if (!confirm('¿Seguro de desactivar este cliente?')) return

    try {
      const result = await clientesApi.delete(clienteId)
      if (!result.success) throw new Error(result.error || 'Error al desactivar cliente')

      toast.success('Cliente desactivado')
      await invalidateCustomerWorkspace(queryClient, selectedCompanyId)
    } catch (error) {
      toast.error(error.message || 'Error al desactivar cliente')
    }
  }

  const handleModalSuccess = async () => {
    setIsModalOpen(false)
    setSelectedCliente(null)

    if (!selectedCompanyId) return
    await invalidateCustomerWorkspace(queryClient, selectedCompanyId)
  }

  const selectedCompany = empresas.find((empresa) => empresa.id === selectedCompanyId)
  const companyShare = stats.total ? Math.round(((stats.companies || 0) / stats.total) * 100) : 0
  const individualShare = stats.total ? Math.round(((stats.individuals || 0) / stats.total) * 100) : 0

  const statCards = useMemo(
    () => [
      {
        label: 'Clientes activos',
        value: stats.total || 0,
        helper: 'Base disponible para facturar y dar seguimiento.',
        icon: Users,
        tone: 'primary',
      },
      {
        label: 'Personas fisicas',
        value: stats.individuals || 0,
        helper: `${individualShare}% de tu cartera actual`,
        icon: UserCheck,
        tone: 'dark',
      },
      {
        label: 'Empresas / RNC',
        value: stats.companies || 0,
        helper: `${companyShare}% del total de clientes`,
        icon: CreditCard,
        tone: 'info',
      },
      {
        label: 'Listos para cobrar',
        value: stats.total || 0,
        helper: 'Todos pueden usarse inmediatamente en nuevas facturas.',
        icon: Building2,
        tone: 'success',
      },
    ],
    [companyShare, individualShare, stats]
  )

  const introAside = (
    <div className="billify-surface-muted border-primary-500/20 bg-gradient-to-br from-primary-50 via-white to-white p-5">
      <p className="billify-section-label">Segmentacion</p>
      <div className="mt-5 space-y-3">
        <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
          <p className="text-sm font-semibold text-dark-light">Empresa activa</p>
          <p className="mt-2 billify-display text-xl font-bold text-dark-DEFAULT">
            {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Personas fisicas</p>
            <p className="mt-2 text-2xl font-black text-dark-DEFAULT">{individualShare}%</p>
          </div>
          <div className="rounded-3xl border border-primary-500/12 bg-white p-4">
            <p className="text-sm font-semibold text-dark-light">Empresas</p>
            <p className="mt-2 text-2xl font-black text-dark-DEFAULT">{companyShare}%</p>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <div className="space-y-6">
      <PageIntro
        eyebrow="Directorio comercial"
        title="Clientes mejor organizados para facturar, cobrar y dar seguimiento"
        description="Concentra tu cartera en una vista mas util: empresa activa, filtros por tipo y un directorio limpio para editar o desactivar sin perder tiempo."
        actions={
          <button
            onClick={handleCreate}
            disabled={!selectedCompanyId || !canManageCustomers}
            className="inline-flex items-center gap-2 rounded-2xl bg-primary-500 px-5 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-5 w-5" />
            <span>Nuevo cliente</span>
          </button>
        }
        aside={introAside}
      />

      {!selectedCompanyId ? (
        <EmptyState
          icon={Building2}
          title="Necesitas una empresa para crear clientes"
          description="La cartera comercial siempre debe vivir dentro de una empresa. Crea o selecciona una para empezar a registrar clientes."
          actionLabel="Ir a empresas"
          onAction={() => navigate('/app/empresas')}
        />
      ) : (
        <>
          <SurfaceCard
            title="Contexto y filtros"
            description="La empresa activa se toma del selector global. Aquí solo enfocas la vista por tipo de cliente y búsqueda comercial."
            action={
              <span className="rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-primary-700">
                {clientes.length} cliente(s)
              </span>
            }
          >
            <div className="rounded-3xl border border-primary-500/12 bg-primary-50/60 p-4">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Empresa activa global</p>
              <p className="mt-2 font-bold text-dark-DEFAULT">
                {selectedCompany?.trade_name || selectedCompany?.legal_name || 'Sin empresa'}
              </p>
              <p className="mt-1 text-sm text-dark-light">
                Cambia la empresa desde el encabezado si quieres trabajar otra cartera.
              </p>
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-[0.85fr_1.2fr]">
              <select value={filterType} onChange={(event) => setFilterType(event.target.value)} className="billify-select">
                <option value="all">Todos los tipos</option>
                <option value="persona">Personas fisicas</option>
                <option value="empresa">Empresas / RNC</option>
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-dark-light" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Buscar por nombre, RNC, cedula o correo..."
                  className="billify-input pl-12"
                />
              </div>
            </div>
          </SurfaceCard>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <MetricCard key={card.label} {...card} />
            ))}
          </div>

          <SurfaceCard
            title="Directorio de clientes"
            description="Vista preparada para trabajar rapido: identifica tipo, contacto principal y acciones sin saturar la pantalla."
            action={isLoading || isFetching ? <Loader2 className="h-5 w-5 animate-spin text-primary-500" /> : null}
          >
            {isLoading ? (
              <div className="flex min-h-[300px] flex-col items-center justify-center">
                <Loader2 className="h-12 w-12 animate-spin text-primary-500" />
                <p className="mt-4 text-sm font-semibold text-dark-light">Cargando clientes...</p>
              </div>
            ) : clientes.length === 0 ? (
              <EmptyState
                icon={Users}
                title={searchTerm || filterType !== 'all' ? 'No encontramos clientes con esos filtros' : 'Todavia no tienes clientes registrados'}
              description={
                  searchTerm || filterType !== 'all'
                    ? 'Prueba con otra combinacion de busqueda o cambia el tipo de cliente para ampliar la lista.'
                    : 'Registra tu primer cliente para comenzar a facturar con un flujo completo y ordenado.'
                }
                actionLabel={searchTerm || filterType !== 'all' ? 'Limpiar filtros' : canManageCustomers ? 'Crear primer cliente' : 'Ver empresas'}
                onAction={searchTerm || filterType !== 'all' ? () => {
                  setSearchTerm('')
                  setFilterType('all')
                } : canManageCustomers ? handleCreate : () => navigate('/app/empresas')}
              />
            ) : (
              <>
                <div className="hidden lg:block billify-table-wrap">
                  <div className="overflow-x-auto">
                    <table className="billify-table">
                      <thead>
                        <tr>
                          <th>Cliente</th>
                          <th>Tipo</th>
                          <th>Identificacion</th>
                          <th>Contacto</th>
                          <th>Estado</th>
                          <th className="text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clientes.map((cliente) => (
                          <tr key={cliente.id}>
                            <td>
                              <div className="flex items-start gap-3">
                                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                                  {cliente.avatar_url ? (
                                    <img src={cliente.avatar_url} alt={cliente.name} className="h-11 w-11 rounded-2xl object-cover" />
                                  ) : (
                                    <Users className="h-5 w-5" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-bold text-dark-DEFAULT">{cliente.name}</p>
                                  {cliente.address ? <p className="mt-1 max-w-[260px] truncate text-xs text-dark-light">{cliente.address}</p> : null}
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="rounded-full border border-primary-500/20 bg-primary-50 px-3 py-1 text-xs font-bold text-primary-700">
                                {formatCustomerType(cliente.customer_type)}
                              </span>
                            </td>
                            <td>{formatIdNumber(cliente.id_number || '', cliente.id_type)}</td>
                            <td>
                              <div className="space-y-1">
                                <p className="text-sm text-dark-DEFAULT">{cliente.phone || 'Sin telefono'}</p>
                                <p className="text-xs text-dark-light">{cliente.email || 'Sin correo'}</p>
                              </div>
                            </td>
                            <td>
                              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                                Activo
                              </span>
                            </td>
                            <td>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => handleEdit(cliente)}
                                  disabled={!canManageCustomers}
                                  className="inline-flex items-center gap-2 rounded-xl border border-secondary-300 px-3 py-2 text-xs font-bold text-dark-light transition hover:border-primary-500 hover:text-dark-DEFAULT"
                                >
                                  <Edit className="h-3.5 w-3.5" />
                                  <span>Editar</span>
                                </button>
                                <button
                                  onClick={() => handleDelete(cliente.id)}
                                  disabled={!canManageCustomers}
                                  className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-100"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  <span>Desactivar</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-4 lg:hidden">
                  {clientes.map((cliente) => (
                    <article key={cliente.id} className="rounded-[24px] border border-primary-500/15 bg-white p-5 shadow-[0_18px_34px_-28px_rgba(32,32,32,0.28)]">
                      <div className="flex items-start gap-3">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-700">
                          {cliente.avatar_url ? (
                            <img src={cliente.avatar_url} alt={cliente.name} className="h-12 w-12 rounded-2xl object-cover" />
                          ) : (
                            <Users className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-dark-DEFAULT">{cliente.name}</p>
                          <p className="mt-1 text-sm text-dark-light">{formatIdNumber(cliente.id_number || '', cliente.id_type)}</p>
                        </div>
                      </div>
                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Tipo</p>
                          <p className="mt-2 font-semibold text-dark-DEFAULT">{formatCustomerType(cliente.customer_type)}</p>
                        </div>
                        <div className="rounded-2xl bg-primary-50/60 p-3">
                          <p className="text-xs font-black uppercase tracking-[0.16em] text-dark-light">Contacto</p>
                          <p className="mt-2 text-sm font-semibold text-dark-DEFAULT">{cliente.phone || 'Sin telefono'}</p>
                          <p className="mt-1 text-xs text-dark-light">{cliente.email || 'Sin correo'}</p>
                        </div>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button onClick={() => handleEdit(cliente)} disabled={!canManageCustomers} className="rounded-xl border border-secondary-300 px-4 py-2 text-sm font-semibold text-dark-light disabled:opacity-50">
                          Editar
                        </button>
                        <button onClick={() => handleDelete(cliente.id)} disabled={!canManageCustomers} className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-600 disabled:opacity-50">
                          Desactivar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </SurfaceCard>
        </>
      )}

      {isModalOpen ? (
        <ClienteModal
          cliente={selectedCliente}
          companyId={selectedCompanyId}
          onClose={() => {
            setIsModalOpen(false)
            setSelectedCliente(null)
          }}
          onSuccess={handleModalSuccess}
        />
      ) : null}
    </div>
  )
}
