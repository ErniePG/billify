import { useEffect, useState } from 'react'
import { Camera, Save, User, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { clientesApi } from '../../hooks/useApi'
import FieldLabel, { FieldHelpIcon } from '../ui/FieldLabel'
import { useCompanySettings } from '../../hooks/useCompanySettings'
import { COMPANY_CURRENCY_OPTIONS } from '../../utils/companySettings'
import { FIELD_HELP } from '../../utils/fieldHelpText'
import { extractImageFileFromInput } from '../../utils/fileUploads'
import { formatCedula, formatDominicanPhone, formatRNC } from '../../utils/inputFormatters'
import { getEmailValidationMessage } from '../../utils/validators'

const normalizeIdNumber = (value, tipo) => {
  const normalized = String(value ?? '').trim()
  if (tipo === 'cedula' || tipo === 'rnc') {
    return normalized.replace(/\D/g, '')
  }
  return normalized
}

const getIdMaxLength = (tipo) => {
  switch (tipo) {
    case 'cedula':
      return 13
    case 'rnc':
      return 13
    default:
      return 20
  }
}

const getIdPlaceholder = (tipo) => {
  switch (tipo) {
    case 'cedula':
      return '000-0000000-0'
    case 'rnc':
      return '000-00000-0'
    case 'pasaporte':
      return 'A00000000'
    default:
      return 'Identificacion'
  }
}

const emptyForm = {
  customer_type: 'persona',
  id_type: 'cedula',
  id_number: '',
  name: '',
  trade_name: '',
  email: '',
  phone: '',
  celular: '',
  address: '',
  city: '',
  province: '',
  zip_code: '',
  has_tax: true,
  retention_rate: 0,
  preferred_currency: '',
  credit_limit: 0,
  credit_days: 0,
  notes: '',
  avatar_url: '',
}

export default function ClienteModal({ cliente, companyId, onClose, onSuccess }) {
  const { companySettings } = useCompanySettings(companyId, { enabled: Boolean(companyId) })
  const [loading, setLoading] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [formData, setFormData] = useState(emptyForm)
  const [formErrors, setFormErrors] = useState({})
  const blockInteraction = loading || uploadingAvatar
  const availableCurrencies = COMPANY_CURRENCY_OPTIONS.filter((option) =>
    (companySettings.supported_currencies || [companySettings.currency]).includes(option.value)
  )

  useEffect(() => {
    if (cliente) {
      setFormData({
        customer_type: cliente.customer_type || 'persona',
        id_type: cliente.id_type || 'cedula',
        id_number: cliente.id_number || '',
        name: cliente.name || '',
        trade_name: cliente.trade_name || '',
        email: cliente.email || '',
        phone: cliente.phone || '',
        celular: cliente.celular || '',
        address: cliente.address || '',
        city: cliente.city || '',
        province: cliente.province || '',
        zip_code: cliente.zip_code || '',
        has_tax: cliente.has_tax !== false,
        retention_rate: cliente.retention_rate || 0,
        preferred_currency: cliente.preferred_currency || '',
        credit_limit: cliente.credit_limit || 0,
        credit_days: cliente.credit_days || 0,
        notes: cliente.notes || '',
        avatar_url: cliente.avatar_url || '',
      })
    } else {
      setFormData(emptyForm)
    }
    setFormErrors({})
  }, [cliente])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    let newValue = type === 'checkbox' ? checked : value

    if (name === 'id_number') {
      if (formData.id_type === 'cedula') newValue = formatCedula(value)
      else if (formData.id_type === 'rnc') newValue = formatRNC(value)
    } else if (name === 'phone' || name === 'celular') {
      newValue = formatDominicanPhone(value)
    }

    setFormData((prev) => ({ ...prev, [name]: newValue }))
    if (name === 'email' && formErrors.email) {
      setFormErrors((prev) => ({ ...prev, email: '' }))
    }
  }

  const handleIdTypeChange = (e) => {
    setFormData((prev) => ({
      ...prev,
      id_type: e.target.value,
      id_number: '',
    }))
  }

  const handleAvatarChange = async (e) => {
    const { file, error } = extractImageFileFromInput(e, {
      maxSizeMb: 2,
      tooLargeMessage: 'La imagen no debe superar 2MB',
    })

    if (error) {
      toast.error(error)
      return
    }

    if (!file) return

    setUploadingAvatar(true)
    try {
      const data = await clientesApi.uploadAvatar(file)

      if (!data.success) throw new Error(data.error || 'Error al subir imagen')

      const avatarUrl = data.data.url
      setFormData((prev) => ({ ...prev, avatar_url: avatarUrl }))

      if (cliente?.id) {
        const update = await clientesApi.update(cliente.id, { avatar_url: avatarUrl })
        if (!update.success) throw new Error(update.error || 'Error al actualizar avatar')
        toast.success('Avatar actualizado')
      } else {
        toast.success('Imagen subida. Guarda el cliente para confirmar.')
      }
    } catch (error) {
      console.error('Error:', error)
      toast.error(error.message || 'Error al subir imagen')
    } finally {
      setUploadingAvatar(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const emailError = getEmailValidationMessage(formData.email)

    if (emailError) {
      setFormErrors({ email: emailError })
      toast.error(emailError)
      return
    }

    setFormErrors({})
    setLoading(true)

    try {
      const payload = {
        ...formData,
        id_number: normalizeIdNumber(formData.id_number, formData.id_type),
        company_id: companyId,
      }
      if (!payload.preferred_currency) delete payload.preferred_currency

      const result = cliente?.id
        ? await clientesApi.update(cliente.id, payload)
        : await clientesApi.create(payload)

      if (!result.success) throw new Error(result.error || 'Error al guardar')

      toast.success(cliente ? 'Cliente actualizado' : 'Cliente creado')
      onSuccess()
    } catch (error) {
      console.error('Error:', error)
      toast.error(error.message || 'Error al guardar')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        <div className="bg-gradient-to-r from-primary-500 to-accent-light p-6 text-dark-DEFAULT">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold">
              {cliente ? 'Editar Cliente' : 'Nuevo Cliente'}
            </h2>
            <button onClick={onClose} disabled={blockInteraction} className="p-2 hover:bg-black/10 rounded-lg transition disabled:cursor-not-allowed disabled:opacity-50">
              <X className="h-6 w-6" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto" style={{ maxHeight: 'calc(90vh - 140px)' }}>
          <div className="space-y-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="w-24 h-24 rounded-full bg-secondary-200 flex items-center justify-center overflow-hidden border-4 border-primary-500">
                  {formData.avatar_url ? (
                    <img src={formData.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <User className="h-12 w-12 text-dark-light" />
                  )}
                </div>
                <label className={`absolute bottom-0 right-0 rounded-full bg-primary-500 p-2 transition ${blockInteraction ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-primary-600'}`}>
                  <Camera className="h-4 w-4 text-dark-DEFAULT" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                    disabled={blockInteraction}
                  />
                </label>
                {uploadingAvatar && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/30">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white" />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel help={FIELD_HELP.customerType} className="block text-sm font-semibold text-dark-light mb-2">
                  Tipo de Cliente
                </FieldLabel>
                <select
                  name="customer_type"
                  value={formData.customer_type}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                >
                  <option value="persona">Persona</option>
                  <option value="empresa">Empresa</option>
                </select>
              </div>
              <div>
                <FieldLabel help={FIELD_HELP.idType} className="block text-sm font-semibold text-dark-light mb-2">
                  Tipo de Identificacion
                </FieldLabel>
                <select
                  name="id_type"
                  value={formData.id_type}
                  onChange={handleIdTypeChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                >
                  <option value="cedula">Cedula</option>
                  <option value="rnc">RNC</option>
                  <option value="pasaporte">Pasaporte</option>
                  <option value="otro">Otro</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel help={FIELD_HELP.idNumber} className="block text-sm font-semibold text-dark-light mb-2">
                  {formData.id_type === 'rnc' ? 'RNC' : formData.id_type === 'cedula' ? 'Cedula' : 'Identificacion'}
                  <span className="text-red-500 ml-1">*</span>
                </FieldLabel>
                <input
                  type="text"
                  name="id_number"
                  value={formData.id_number}
                  onChange={handleChange}
                  inputMode={formData.id_type === 'cedula' || formData.id_type === 'rnc' ? 'numeric' : 'text'}
                  maxLength={getIdMaxLength(formData.id_type)}
                  placeholder={getIdPlaceholder(formData.id_type)}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                  required
                />
                <p className="text-xs text-dark-light mt-1">
                  {formData.id_type === 'cedula' && 'Formato: 000-0000000-0 (11 digitos)'}
                  {formData.id_type === 'rnc' && 'Formato: 000-00000-0 (9 u 11 digitos)'}
                </p>
              </div>
              <div>
                <FieldLabel help={FIELD_HELP.customerName} className="block text-sm font-semibold text-dark-light mb-2">
                  {formData.customer_type === 'empresa' ? 'Razon Social' : 'Nombre Completo'}
                  <span className="text-red-500 ml-1">*</span>
                </FieldLabel>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                  required
                />
              </div>
            </div>

            {formData.customer_type === 'empresa' && (
              <div>
                <FieldLabel help={FIELD_HELP.tradeName} className="block text-sm font-semibold text-dark-light mb-2">
                  Nombre Comercial
                </FieldLabel>
                <input
                  type="text"
                  name="trade_name"
                  value={formData.trade_name}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel help={FIELD_HELP.email} className="block text-sm font-semibold text-dark-light mb-2">Email</FieldLabel>
                <input
                  type="text"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  inputMode="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="email"
                  spellCheck={false}
                  placeholder="ejemplo@correo.com"
                  className={`w-full px-4 py-2 border-2 rounded-lg focus:outline-none focus:border-primary-500 ${formErrors.email ? 'border-red-500' : 'border-secondary-300'}`}
                />
                {formErrors.email && <p className="mt-1 text-sm font-semibold text-red-600">{formErrors.email}</p>}
              </div>
              <div>
                <FieldLabel help={FIELD_HELP.phone} className="block text-sm font-semibold text-dark-light mb-2">Telefono</FieldLabel>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="809-000-0000"
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <FieldLabel help={FIELD_HELP.address} className="block text-sm font-semibold text-dark-light mb-2">Direccion</FieldLabel>
              <textarea
                name="address"
                value={formData.address}
                onChange={handleChange}
                rows={2}
                className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel help={FIELD_HELP.city} className="block text-sm font-semibold text-dark-light mb-2">Ciudad</FieldLabel>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>
              <div>
                <FieldLabel help={FIELD_HELP.province} className="block text-sm font-semibold text-dark-light mb-2">Provincia</FieldLabel>
                <input
                  type="text"
                  name="province"
                  value={formData.province}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>
            </div>

            <div>
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  name="has_tax"
                  checked={formData.has_tax}
                  onChange={handleChange}
                  disabled={!companySettings.allow_tax_exempt_customers}
                  className="w-5 h-5 text-primary-500 border-2 border-secondary-300 rounded focus:ring-primary-500"
                />
                <span className="text-sm font-semibold text-dark-light">
                  {companySettings.allow_tax_exempt_customers ? 'Aplica ITBIS a este cliente' : 'ITBIS obligatorio para esta empresa'}
                  <span className="ml-1.5 inline-flex align-middle">
                    <FieldHelpIcon help={FIELD_HELP.hasTax} />
                  </span>
                </span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <FieldLabel help={FIELD_HELP.retentionRate} className="block text-sm font-semibold text-dark-light mb-2">Retencion por defecto (%)</FieldLabel>
                <input
                  type="number"
                  name="retention_rate"
                  min="0"
                  max="100"
                  step="0.01"
                  value={formData.retention_rate}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                />
              </div>
              <div>
                <FieldLabel help={FIELD_HELP.preferredCurrency} className="block text-sm font-semibold text-dark-light mb-2">Moneda preferida</FieldLabel>
                <select
                  name="preferred_currency"
                  value={formData.preferred_currency}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
                >
                  <option value="">Usar moneda base de la empresa</option>
                  {availableCurrencies.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <FieldLabel help={FIELD_HELP.notes} className="block text-sm font-semibold text-dark-light mb-2">Notas</FieldLabel>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows={3}
                placeholder="Notas adicionales sobre el cliente..."
                className="w-full px-4 py-2 border-2 border-secondary-300 rounded-lg focus:outline-none focus:border-primary-500"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-4 pt-6 border-t-2 border-secondary-200 mt-6">
            <button
              type="button"
              onClick={onClose}
              disabled={blockInteraction}
              className="px-6 py-2 border-2 border-secondary-300 text-dark-light rounded-lg font-semibold hover:bg-secondary-100 transition disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={blockInteraction}
              className="flex items-center space-x-2 bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT px-6 py-2 rounded-lg font-semibold transition disabled:opacity-50"
            >
              <Save className="h-5 w-5" />
              <span>{blockInteraction ? (uploadingAvatar ? 'Subiendo...' : 'Guardando...') : cliente ? 'Actualizar' : 'Guardar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
