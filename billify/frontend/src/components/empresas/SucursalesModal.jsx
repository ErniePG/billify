import { useCallback, useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Edit2,
  FileText,
  Hash,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { API_URL } from '../../config/api'
import FieldLabel, { FieldHelpIcon } from '../ui/FieldLabel'
import { useAuthStore } from '../../store/authStore'
import { invalidateBranchWorkspace } from '../../hooks/useWorkspaceQueries'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { formatDominicanPhone, formatPositiveInteger } from '../../utils/inputFormatters'
import { getEmailValidationMessage } from '../../utils/validators'

const emptyForm = {
  name: '',
  code: '',
  address: '',
  phone: '',
  email: '',
  ncf_series: '',
  warehouse: '',
  is_main: false,
  is_active: true,
  sequence_start_number: '1',
  sequence_current_number: '0',
  sequence_end_number: '999999',
  sequence_expiry_date: '',
}

const sequenceAlertStyles = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  critical: 'border-orange-200 bg-orange-50 text-orange-700',
  exhausted: 'border-red-200 bg-red-50 text-red-700',
  expired: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700',
}

const formatSequenceValue = (value) => {
  const numeric = Number.parseInt(value, 10)
  if (!Number.isFinite(numeric)) return '0'
  return numeric.toLocaleString('es-DO')
}

export default function SucursalesModal({ empresa, onClose }) {
  const queryClient = useQueryClient()
  const [sucursales, setSucursales] = useState([])
  const [stats, setStats] = useState({ total: 0, active: 0, main: 0, sequence_alerts: 0 })
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingSucursal, setEditingSucursal] = useState(null)
  const [formData, setFormData] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const { getToken } = useAuthStore()

  const fetchSucursales = useCallback(async () => {
    if (!empresa?.id) return

    setLoading(true)
    try {
      const token = getToken()
      const response = await fetch(`${API_URL}/branches?company_id=${empresa.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!response.ok) throw new Error('Error al cargar sucursales')

      const data = await response.json()
      if (!data.success) throw new Error(data.error || 'Error al cargar sucursales')

      const all = data.data || []
      const backendStats = data.stats || {}
      setSucursales(all)
      setStats({
        total: backendStats.total ?? all.length,
        active: backendStats.active ?? all.filter((item) => item.is_active).length,
        main: backendStats.main ?? all.filter((item) => item.is_main).length,
        sequence_alerts:
          backendStats.sequence_alerts ??
          all.filter((item) => ['warning', 'critical', 'exhausted', 'expired'].includes(item.invoice_sequence?.alert_level)).length,
      })
    } catch (error) {
      console.error('Error fetching branches:', error)
      toast.error(error.message || 'Error al cargar sucursales')
    } finally {
      setLoading(false)
    }
  }, [empresa?.id, getToken])

  useEffect(() => {
    void fetchSucursales()
  }, [fetchSucursales])

  const resetForm = () => {
    setFormData(emptyForm)
    setFormErrors({})
    setEditingSucursal(null)
    setShowForm(false)
  }

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target
    let nextValue = type === 'checkbox' ? checked : value

    if (name === 'phone') {
      nextValue = formatDominicanPhone(value)
    }

    if (['sequence_start_number', 'sequence_current_number', 'sequence_end_number'].includes(name)) {
      nextValue = formatPositiveInteger(value, 9)
    }

    setFormData((current) => ({
      ...current,
      [name]: nextValue,
    }))
    if (name === 'email' && formErrors.email) {
      setFormErrors((current) => ({ ...current, email: '' }))
    }
  }

  const handleEdit = (sucursal) => {
    const sequence = sucursal.invoice_sequence || {}
    setEditingSucursal(sucursal)
    setFormData({
      name: sucursal.name || '',
      code: sucursal.code || '',
      address: sucursal.address || '',
      phone: sucursal.phone || '',
      email: sucursal.email || '',
      ncf_series: sucursal.ncf_series || '',
      warehouse: sucursal.warehouse || '',
      is_main: Boolean(sucursal.is_main),
      is_active: sucursal.is_active !== false,
      sequence_start_number: String(sequence.start_number ?? 1),
      sequence_current_number: String(sequence.current_number ?? 0),
      sequence_end_number: String(sequence.end_number ?? 999999),
      sequence_expiry_date: sequence.expiry_date || '',
    })
    setFormErrors({})
    setShowForm(true)
  }

  const handleDelete = async (sucursalId) => {
    if (!confirm('¿Estás seguro de desactivar esta sucursal?')) return

    try {
      const token = getToken()
      const response = await fetch(`${API_URL}/branches/${sucursalId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Error al desactivar sucursal')
      toast.success('Sucursal desactivada')
      await fetchSucursales()
      await invalidateBranchWorkspace(queryClient, empresa.id)
    } catch (error) {
      toast.error(error.message || 'Error al desactivar sucursal')
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const emailError = getEmailValidationMessage(formData.email)

    if (emailError) {
      setFormErrors({ email: emailError })
      toast.error(emailError)
      return
    }

    setFormErrors({})
    setSubmitting(true)

    try {
      const token = getToken()
      const payload = {
        ...formData,
        company_id: empresa.id,
      }

      const endpoint = editingSucursal
        ? `${API_URL}/branches/${editingSucursal.id}`
        : `${API_URL}/branches`
      const method = editingSucursal ? 'PUT' : 'POST'

      const response = await fetch(endpoint, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Error al guardar sucursal')
      }

      toast.success(editingSucursal ? 'Sucursal actualizada' : 'Sucursal creada')
      await fetchSucursales()
      await invalidateBranchWorkspace(queryClient, empresa.id)
      resetForm()
    } catch (error) {
      toast.error(error.message || 'Error al guardar sucursal')
    } finally {
      setSubmitting(false)
    }
  }

  const renderSequenceAlert = (sequence) => {
    if (!sequence) {
      return (
        <span className="rounded-full border border-secondary-300 bg-secondary-50 px-3 py-1 text-xs font-semibold text-dark-light">
          Secuencia pendiente
        </span>
      )
    }

    const alertLevel = sequence.alert_level || 'ok'
    const labelMap = {
      ok: 'Operativa',
      warning: 'Quedan pocos números',
      critical: 'Secuencia crítica',
      exhausted: 'Secuencia agotada',
      expired: 'Secuencia vencida',
    }

    return (
      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${sequenceAlertStyles[alertLevel] || sequenceAlertStyles.ok}`}>
        {labelMap[alertLevel]}
      </span>
    )
  }

  const bodyMaxHeight = showForm ? 'max-h-[calc(90vh-13.5rem)]' : 'max-h-[calc(90vh-15rem)]'

  return (
    <div className="fixed inset-0 z-50 bg-black/55 p-4">
      <div className="flex h-full items-center justify-center overflow-y-auto">
        <div className="flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
          <div className="bg-gradient-to-r from-primary-500 to-secondary-500 p-6 text-dark-DEFAULT">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold">Gestionar sucursales</h2>
                <p className="mt-1 text-sm text-dark-light">{empresa.legal_name}</p>
              </div>
              <button onClick={onClose} className="rounded-lg p-2 transition hover:bg-white/20">
                <X className="h-6 w-6" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-4">
              <div className="rounded-xl bg-white/12 p-4 backdrop-blur-sm">
                <p className="text-sm opacity-90">Total</p>
                <p className="mt-2 text-3xl font-bold">{stats.total}</p>
              </div>
              <div className="rounded-xl bg-white/12 p-4 backdrop-blur-sm">
                <p className="text-sm opacity-90">Activas</p>
                <p className="mt-2 text-3xl font-bold">{stats.active}</p>
              </div>
              <div className="rounded-xl bg-white/12 p-4 backdrop-blur-sm">
                <p className="text-sm opacity-90">Principal</p>
                <p className="mt-2 text-3xl font-bold">{stats.main}</p>
              </div>
              <div className="rounded-xl bg-white/12 p-4 backdrop-blur-sm">
                <p className="text-sm opacity-90">Alertas de numeración</p>
                <p className="mt-2 text-3xl font-bold">{stats.sequence_alerts}</p>
              </div>
            </div>
          </div>

          <div className={`overflow-y-auto p-6 ${bodyMaxHeight}`}>
            {!showForm ? (
              <>
                <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-dark-DEFAULT">Sucursales ({sucursales.length})</h3>
                    <p className="mt-1 text-sm text-dark-light">
                      Cada sucursal mantiene su almacén, prefijo operativo y control de numeración asociado.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowForm(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-primary-500 px-4 py-2 font-semibold text-dark-DEFAULT transition hover:bg-primary-600"
                  >
                    <Plus className="h-5 w-5" />
                    <span>Nueva sucursal</span>
                  </button>
                </div>

                {loading ? (
                  <div className="py-12 text-center">
                    <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-500 border-r-transparent" />
                    <p className="mt-4 text-dark-light">Cargando sucursales...</p>
                  </div>
                ) : sucursales.length === 0 ? (
                  <div className="py-12 text-center">
                    <Building2 className="mx-auto mb-4 h-16 w-16 text-dark-light" />
                    <p className="text-dark-light">No hay sucursales registradas</p>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {sucursales.map((sucursal) => {
                      const sequence = sucursal.invoice_sequence

                      return (
                        <div
                          key={sucursal.id}
                          className={`rounded-2xl border-2 p-5 transition ${
                            sucursal.is_active
                              ? 'border-secondary-300 bg-white hover:border-primary-500'
                              : 'border-gray-300 bg-gray-50 opacity-70'
                          }`}
                        >
                          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                            <div className="flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-lg font-bold text-dark-DEFAULT">{sucursal.name}</h4>
                                {sucursal.is_main ? (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-primary-500 px-2.5 py-1 text-xs font-semibold text-dark-DEFAULT">
                                    <Star className="h-3 w-3 fill-current" />
                                    <span>Principal</span>
                                  </span>
                                ) : null}
                                {!sucursal.is_active ? (
                                  <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">Inactiva</span>
                                ) : null}
                                {renderSequenceAlert(sequence)}
                              </div>

                              <div className="mt-4 grid gap-3 text-sm text-dark-light md:grid-cols-2 xl:grid-cols-3">
                                {sucursal.code ? (
                                  <div className="flex items-center gap-2">
                                    <Hash className="h-4 w-4 text-primary-600" />
                                    <span>Código: <strong>{sucursal.code}</strong></span>
                                  </div>
                                ) : null}
                                {sequence ? (
                                  <div className="flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-primary-600" />
                                    <span>Prefijo: <strong>{sequence.prefix}</strong></span>
                                  </div>
                                ) : null}
                                {sucursal.warehouse ? (
                                  <div className="flex items-center gap-2">
                                    <Package className="h-4 w-4 text-primary-600" />
                                    <span>Almacén: <strong>{sucursal.warehouse}</strong></span>
                                  </div>
                                ) : null}
                                {sequence ? (
                                  <div className="flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-primary-600" />
                                    <span>Próxima factura: <strong>{sequence.next_invoice_number}</strong></span>
                                  </div>
                                ) : null}
                                {sequence ? (
                                  <div className="flex items-center gap-2">
                                    <AlertTriangle className="h-4 w-4 text-primary-600" />
                                    <span>Disponibles: <strong>{formatSequenceValue(sequence.remaining_numbers)}</strong></span>
                                  </div>
                                ) : null}
                                {sequence?.expiry_date ? (
                                  <div className="flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4 text-primary-600" />
                                    <span>Vence: <strong>{sequence.expiry_date}</strong></span>
                                  </div>
                                ) : null}
                                {sucursal.ncf_series ? (
                                  <div className="flex items-center gap-2">
                                    <FileText className="h-4 w-4 text-primary-600" />
                                    <span>Serie: <strong>{sucursal.ncf_series}</strong></span>
                                  </div>
                                ) : null}
                                {sucursal.phone ? (
                                  <div className="flex items-center gap-2">
                                    <Phone className="h-4 w-4 text-primary-600" />
                                    <span>{sucursal.phone}</span>
                                  </div>
                                ) : null}
                                {sucursal.email ? (
                                  <div className="flex items-center gap-2">
                                    <Mail className="h-4 w-4 text-primary-600" />
                                    <span>{sucursal.email}</span>
                                  </div>
                                ) : null}
                                {sucursal.address ? (
                                  <div className="flex items-center gap-2 md:col-span-2 xl:col-span-3">
                                    <MapPin className="h-4 w-4 text-primary-600" />
                                    <span>{sucursal.address}</span>
                                  </div>
                                ) : null}
                              </div>
                            </div>

                            <div className="flex gap-2 lg:ml-4">
                              <button
                                onClick={() => handleEdit(sucursal)}
                                className="rounded-lg p-2 transition hover:bg-primary-100"
                                title="Editar"
                              >
                                <Edit2 className="h-5 w-5 text-primary-600" />
                              </button>
                              {!sucursal.is_main ? (
                                <button
                                  onClick={() => handleDelete(sucursal.id)}
                                  className="rounded-lg p-2 transition hover:bg-red-100"
                                  title="Desactivar"
                                >
                                  <Trash2 className="h-5 w-5 text-red-600" />
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="mb-6 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-dark-DEFAULT">
                      {editingSucursal ? 'Editar sucursal' : 'Nueva sucursal'}
                    </h3>
                    <p className="mt-1 text-sm text-dark-light">
                      Define datos operativos, almacén y límites de numeración desde una sola vista.
                    </p>
                  </div>
                  <button onClick={resetForm} className="text-dark-light transition hover:text-dark-DEFAULT">
                    <X className="h-6 w-6" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <FieldLabel help={FIELD_HELP.branchName}>
                        Nombre <span className="text-red-500">*</span>
                      </FieldLabel>
                      <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleInputChange}
                        className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                        required
                      />
                    </div>
                    <div>
                      <FieldLabel help={FIELD_HELP.branchCode}>Código</FieldLabel>
                      <input
                        type="text"
                        name="code"
                        value={formData.code}
                        onChange={handleInputChange}
                        placeholder="Ej: SUC01"
                        className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <FieldLabel help={FIELD_HELP.address}>Dirección</FieldLabel>
                    <textarea
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      rows={3}
                      className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <FieldLabel help={FIELD_HELP.phone}>Teléfono</FieldLabel>
                      <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleInputChange}
                        inputMode="numeric"
                        maxLength={12}
                        placeholder="809-555-1234"
                        className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <FieldLabel help={FIELD_HELP.email}>Email</FieldLabel>
                      <input
                        type="text"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        inputMode="email"
                        autoCapitalize="none"
                        autoCorrect="off"
                        autoComplete="email"
                        spellCheck={false}
                        className={`w-full rounded-lg border-2 px-4 py-3 focus:border-primary-500 focus:outline-none ${formErrors.email ? 'border-red-500' : 'border-secondary-300'}`}
                      />
                      {formErrors.email ? <p className="mt-1 text-sm font-semibold text-red-600">{formErrors.email}</p> : null}
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <FieldLabel help={FIELD_HELP.ncfSeries}>Serie / prefijo visible</FieldLabel>
                      <input
                        type="text"
                        name="ncf_series"
                        value={formData.ncf_series}
                        onChange={handleInputChange}
                        placeholder="Ej: B01"
                        className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <FieldLabel help={FIELD_HELP.warehouse}>Almacén</FieldLabel>
                      <input
                        type="text"
                        name="warehouse"
                        value={formData.warehouse}
                        onChange={handleInputChange}
                        placeholder="Ej: ALM-PRINCIPAL"
                        className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
                    <div className="flex items-start gap-3">
                      <FileText className="mt-0.5 h-5 w-5 text-primary-600" />
                      <div className="flex-1">
                        <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Numeración operativa</p>
                        <p className="mt-2 text-sm leading-6 text-dark-light">
                          Billify usa esta secuencia para generar los números de factura de la sucursal. El prefijo se toma de la serie o del código.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                      <div>
                        <FieldLabel help={FIELD_HELP.sequenceStart}>Número inicial</FieldLabel>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          name="sequence_start_number"
                          value={formData.sequence_start_number}
                          onChange={handleInputChange}
                          className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <FieldLabel help={FIELD_HELP.sequenceCurrent}>Último usado</FieldLabel>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          name="sequence_current_number"
                          value={formData.sequence_current_number}
                          onChange={handleInputChange}
                          className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <FieldLabel help={FIELD_HELP.sequenceEnd}>Límite final</FieldLabel>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          name="sequence_end_number"
                          value={formData.sequence_end_number}
                          onChange={handleInputChange}
                          className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <FieldLabel help={FIELD_HELP.sequenceExpiry}>Vencimiento</FieldLabel>
                        <input
                          type="date"
                          name="sequence_expiry_date"
                          value={formData.sequence_expiry_date}
                          onChange={handleInputChange}
                          className="w-full rounded-lg border-2 border-secondary-300 px-4 py-3 focus:border-primary-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        name="is_main"
                        checked={formData.is_main}
                        onChange={handleInputChange}
                        className="h-5 w-5 rounded border-2 border-secondary-300 text-primary-500 focus:ring-primary-500"
                      />
                      <span className="text-sm font-semibold text-dark-light">
                        Sucursal principal
                        <span className="ml-1.5 inline-flex align-middle">
                          <FieldHelpIcon help={FIELD_HELP.mainBranch} />
                        </span>
                      </span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        name="is_active"
                        checked={formData.is_active}
                        onChange={handleInputChange}
                        className="h-5 w-5 rounded border-2 border-secondary-300 text-primary-500 focus:ring-primary-500"
                      />
                      <span className="text-sm font-semibold text-dark-light">
                        Activa
                        <span className="ml-1.5 inline-flex align-middle">
                          <FieldHelpIcon help={FIELD_HELP.activeBranch} />
                        </span>
                      </span>
                    </label>
                  </div>

                  <div className="flex justify-end gap-4 border-t-2 border-secondary-200 pt-4">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-lg border-2 border-secondary-300 px-6 py-3 font-semibold text-dark-light transition hover:bg-secondary-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-lg bg-primary-500 px-6 py-3 font-semibold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Save className="h-5 w-5" />
                      <span>{submitting ? 'Guardando...' : editingSucursal ? 'Actualizar' : 'Guardar sucursal'}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
