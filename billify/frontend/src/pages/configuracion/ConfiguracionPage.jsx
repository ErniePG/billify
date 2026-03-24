import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Building2,
  Camera,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  Palette,
  Save,
  Shield,
  Upload,
  User,
} from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'

import { configuracionApi, empresasApi } from '../../hooks/useApi'
import { useAuthStore } from '../../store/authStore'
import {
  DEFAULT_USER_PREFERENCES,
  applyUserPreferences,
  getStoredUserPreferences,
  saveAndApplyUserPreferences,
} from '../../utils/userPreferences'

const COMPANY_SETTINGS_PREFIX = 'billify.company_settings.'
const DEFAULT_COMPANY_SETTINGS = {
  currency: 'RD$',
  tax_rate: 18,
  payment_terms_days: 30,
  default_invoice_notes: '',
  invoice_footer: 'Thank you for doing business with us.',
  email_reply_to: '',
  email_cc: '',
  email_signature: '',
  auto_send_invoice: false,
  attach_pdf_to_email: true,
  send_payment_receipt: true,
}

const profileSchema = z.object({
  first_name: z.string().min(2, 'Minimo 2 caracteres'),
  last_name: z.string().min(2, 'Minimo 2 caracteres'),
  phone: z.string().optional(),
})

const passwordSchema = z
  .object({
    newPassword: z.string().min(6, 'Minimo 6 caracteres'),
    confirmPassword: z.string().min(6, 'Minimo 6 caracteres'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Las contrasenas no coinciden',
    path: ['confirmPassword'],
  })

const getStoredCompanySettings = (companyId) => {
  if (!companyId) return { ...DEFAULT_COMPANY_SETTINGS }

  try {
    const raw = localStorage.getItem(`${COMPANY_SETTINGS_PREFIX}${companyId}`)
    if (!raw) return { ...DEFAULT_COMPANY_SETTINGS }
    return { ...DEFAULT_COMPANY_SETTINGS, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_COMPANY_SETTINGS }
  }
}

const persistCompanySettings = (companyId, settings) => {
  if (!companyId) return settings
  const normalized = { ...DEFAULT_COMPANY_SETTINGS, ...(settings || {}) }
  localStorage.setItem(`${COMPANY_SETTINGS_PREFIX}${companyId}`, JSON.stringify(normalized))
  return normalized
}

const tabs = [
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'seguridad', label: 'Seguridad', icon: Shield },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell },
  { id: 'facturacion', label: 'Facturacion', icon: FileText },
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'email', label: 'Email', icon: Mail },
]

const checkboxCardClass = 'rounded-xl border-2 border-primary-500/20 bg-primary-50 p-4'

export default function ConfiguracionPage() {
  const { user, updateAvatar, updatePassword, updateProfile } = useAuthStore()

  const [activeTab, setActiveTab] = useState('perfil')
  const [companies, setCompanies] = useState([])
  const [selectedCompanyId, setSelectedCompanyId] = useState(null)
  const [userPreferences, setUserPreferences] = useState(getStoredUserPreferences())
  const [companySettings, setCompanySettings] = useState({ ...DEFAULT_COMPANY_SETTINGS })
  const [settingsMeta, setSettingsMeta] = useState({ user_persisted: true, company_persisted: true })
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [loadingKey, setLoadingKey] = useState('')

  const roleLabel = useMemo(() => {
    const labels = {
      admin: 'Administrador',
      contador: 'Contador',
      cajero: 'Cajero',
      user: 'Usuario',
    }
    return labels[user?.role] || 'Usuario'
  }, [user])

  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    reset: resetProfile,
    formState: { errors: profileErrors },
  } = useForm({ resolver: zodResolver(profileSchema) })

  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    reset: resetPassword,
    formState: { errors: passwordErrors },
  } = useForm({ resolver: zodResolver(passwordSchema) })

  useEffect(() => {
    if (!user) return
    resetProfile({
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      phone: user.phone || '',
    })
  }, [user, resetProfile])

  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const result = await empresasApi.getAll()
        if (!result.success) throw new Error(result.error || 'Error loading companies')
        const nextCompanies = result.data || []
        setCompanies(nextCompanies)
        if (nextCompanies.length > 0) {
          setSelectedCompanyId(user?.company_id || nextCompanies[0].id)
        }
      } catch (error) {
        console.error('Error loading companies:', error)
      }
    }

    loadCompanies()
  }, [user])

  useEffect(() => {
    const loadPreferences = async () => {
      const localUserPreferences = getStoredUserPreferences()
      const localCompanySettings = selectedCompanyId
        ? getStoredCompanySettings(selectedCompanyId)
        : { ...DEFAULT_COMPANY_SETTINGS }

      setUserPreferences(localUserPreferences)
      setCompanySettings(localCompanySettings)
      applyUserPreferences(localUserPreferences)

      try {
        const result = await configuracionApi.getPreferences(selectedCompanyId)
        if (!result.success) throw new Error(result.error || 'Error loading settings')

        const backendUserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          ...(result.data?.user_preferences || {}),
        }
        const backendCompanySettings = {
          ...DEFAULT_COMPANY_SETTINGS,
          ...(result.data?.company_settings || {}),
        }

        setUserPreferences(backendUserPreferences)
        setCompanySettings(backendCompanySettings)
        setSettingsMeta(result.data?.meta || { user_persisted: true, company_persisted: true })

        saveAndApplyUserPreferences(backendUserPreferences)
        if (selectedCompanyId) {
          persistCompanySettings(selectedCompanyId, backendCompanySettings)
        }
      } catch (error) {
        console.error('Error loading settings:', error)
      }
    }

    loadPreferences()
  }, [selectedCompanyId])

  const saveSettings = async (payload, successMessage) => {
    setLoadingKey(successMessage)
    try {
      const result = await configuracionApi.updatePreferences({
        company_id: selectedCompanyId,
        ...payload,
      })

      if (!result.success) throw new Error(result.error || 'Error updating settings')

      if (payload.user_preferences) {
        const nextUserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          ...(result.data?.user_preferences || payload.user_preferences),
        }
        setUserPreferences(nextUserPreferences)
        saveAndApplyUserPreferences(nextUserPreferences)
      }

      if (payload.company_settings) {
        const nextCompanySettings = {
          ...DEFAULT_COMPANY_SETTINGS,
          ...(result.data?.company_settings || payload.company_settings),
        }
        setCompanySettings(nextCompanySettings)
        persistCompanySettings(selectedCompanyId, nextCompanySettings)
      }

      setSettingsMeta(result.data?.meta || { user_persisted: true, company_persisted: true })
      toast.success(successMessage)
    } catch (error) {
      console.error('Error saving settings:', error)

      if (payload.user_preferences) {
        saveAndApplyUserPreferences(payload.user_preferences)
        setUserPreferences((current) => ({ ...current, ...payload.user_preferences }))
      }

      if (payload.company_settings) {
        persistCompanySettings(selectedCompanyId, payload.company_settings)
        setCompanySettings((current) => ({ ...current, ...payload.company_settings }))
      }

      toast.success(`${successMessage} (guardado local)`)
    } finally {
      setLoadingKey('')
    }
  }

  const handleProfileSubmit = async (data) => {
    setLoadingKey('profile')
    try {
      await updateProfile(data)
      toast.success('Perfil actualizado')
    } catch (error) {
      console.error('Error updating profile:', error)
      toast.error(error.message || 'Error al actualizar perfil')
    } finally {
      setLoadingKey('')
    }
  }

  const handlePasswordSubmit = async (data) => {
    setLoadingKey('password')
    try {
      await updatePassword(data.newPassword)
      resetPassword()
      toast.success('Contrasena actualizada')
    } catch (error) {
      console.error('Error updating password:', error)
      toast.error(error.message || 'Error al actualizar contrasena')
    } finally {
      setLoadingKey('')
    }
  }

  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Solo se permiten imagenes')
      return
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('La imagen no puede superar 2MB')
      return
    }

    const reader = new FileReader()
    reader.onloadend = () => setAvatarPreview(reader.result)
    reader.readAsDataURL(file)

    setLoadingKey('avatar')
    try {
      await updateAvatar(file)
      toast.success('Foto actualizada')
    } catch (error) {
      console.error('Error uploading avatar:', error)
      setAvatarPreview(null)
      toast.error(error.message || 'Error al subir la foto')
    } finally {
      setLoadingKey('')
    }
  }

  const updateUserPreferenceField = (key, value) => {
    setUserPreferences((current) => ({ ...current, [key]: value }))
  }

  const updateCompanySettingField = (key, value) => {
    setCompanySettings((current) => ({ ...current, [key]: value }))
  }

  const avatarUrl = avatarPreview || user?.avatar_url || null
  const initials = `${user?.first_name?.[0] || user?.email?.[0] || 'U'}${user?.last_name?.[0] || ''}`.toUpperCase()

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Configuracion</h1>
          <p className="mt-2 text-dark-light">Ajusta tu perfil, preferencias y experiencia en la app.</p>
        </div>
      </div>

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-2 shadow-md">
        <div className="flex gap-2 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-w-max items-center gap-2 rounded-lg px-4 py-3 font-semibold transition ${
                activeTab === tab.id ? 'bg-primary-500 text-dark-DEFAULT' : 'text-dark-light hover:bg-primary-50'
              }`}
            >
              <tab.icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {companies.length > 0 && ['facturacion', 'email'].includes(activeTab) && (
        <div className="rounded-xl border-2 border-primary-500/20 bg-white p-4 shadow-md">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary-500" />
            <label className="text-sm font-semibold text-dark-light">Empresa:</label>
            <select
              value={selectedCompanyId || ''}
              onChange={(event) => setSelectedCompanyId(Number(event.target.value))}
              className="flex-1 rounded-lg border-2 border-secondary-300 px-3 py-2 font-semibold text-dark-DEFAULT focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.legal_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
        {(settingsMeta.user_persisted === false || settingsMeta.company_persisted === false) && (
          <div className="mb-6 rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-sm text-yellow-800">
            Algunas preferencias se estan guardando localmente. Si quieres persistencia completa en Supabase, ejecuta el SQL nuevo de settings y reportes.
          </div>
        )}

        {activeTab === 'perfil' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-4 md:flex-row md:items-center">
              <div className="relative">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="h-24 w-24 rounded-full border-4 border-primary-500 object-cover" />
                ) : (
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-primary-500 bg-primary-500 text-3xl font-bold text-dark-DEFAULT">
                    {initials}
                  </div>
                )}
                <label htmlFor="avatar-upload" className="absolute bottom-0 right-0 cursor-pointer rounded-full bg-dark-DEFAULT p-2 text-primary-500 transition hover:bg-dark-light">
                  <Camera className="h-4 w-4" />
                  <input id="avatar-upload" type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />
                </label>
              </div>
              <div className="flex-1">
                <p className="text-lg font-bold text-dark-DEFAULT">{user?.email}</p>
                <p className="text-sm text-dark-light">Rol actual: {roleLabel}</p>
                <label htmlFor="avatar-upload" className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-lg bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT transition hover:bg-primary-600">
                  <Upload className="h-4 w-4" />
                  <span>{loadingKey === 'avatar' ? 'Subiendo...' : 'Cambiar foto'}</span>
                </label>
              </div>
            </div>

            <form onSubmit={handleSubmitProfile(handleProfileSubmit)} className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Nombre</label>
                <input {...registerProfile('first_name')} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                {profileErrors.first_name && <p className="mt-1 text-sm text-red-600">{profileErrors.first_name.message}</p>}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Apellido</label>
                <input {...registerProfile('last_name')} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                {profileErrors.last_name && <p className="mt-1 text-sm text-red-600">{profileErrors.last_name.message}</p>}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Email</label>
                <input value={user?.email || ''} disabled className="w-full cursor-not-allowed rounded-xl border-2 border-secondary-300 bg-secondary-100 px-4 py-3" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Telefono</label>
                <input {...registerProfile('phone')} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="md:col-span-2">
                <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600">
                  <Save className="h-5 w-5" />
                  <span>{loadingKey === 'profile' ? 'Guardando...' : 'Guardar perfil'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'seguridad' && (
          <div className="space-y-6">
            <div className="rounded-xl border-2 border-primary-500/20 bg-primary-50 p-5">
              <div className="flex items-center gap-3">
                <Shield className="h-8 w-8 text-primary-500" />
                <div>
                  <h2 className="text-xl font-bold text-dark-DEFAULT">Seguridad de cuenta</h2>
                  <p className="text-sm text-dark-light">Actualiza tu contrasena y protege el acceso a tu sesion.</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitPassword(handlePasswordSubmit)} className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Nueva contrasena</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    {...registerPassword('newPassword')}
                    className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 pr-12 focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                  <button type="button" onClick={() => setShowPassword((current) => !current)} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-light">
                    {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                  </button>
                </div>
                {passwordErrors.newPassword && <p className="mt-1 text-sm text-red-600">{passwordErrors.newPassword.message}</p>}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Confirmar contrasena</label>
                <input
                  type="password"
                  {...registerPassword('confirmPassword')}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                {passwordErrors.confirmPassword && <p className="mt-1 text-sm text-red-600">{passwordErrors.confirmPassword.message}</p>}
              </div>
              <div className="md:col-span-2">
                <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600">
                  <Lock className="h-5 w-5" />
                  <span>{loadingKey === 'password' ? 'Actualizando...' : 'Actualizar contrasena'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'notificaciones' && (
          <div className="space-y-4">
            {[
              ['email_notifications', 'Alertas por email', 'Recibe avisos generales de la cuenta.'],
              ['invoice_notifications', 'Facturas', 'Avisos cuando se creen o anulen facturas.'],
              ['payment_notifications', 'Pagos', 'Avisos cuando se registren cobros o recibos.'],
              ['report_notifications', 'Reportes', 'Avisos cuando un reporte quede listo.'],
              ['marketing_notifications', 'Novedades', 'Mensajes sobre mejoras y novedades del producto.'],
            ].map(([key, title, description]) => (
              <label key={key} className={`${checkboxCardClass} flex cursor-pointer items-start justify-between gap-4`}>
                <div>
                  <p className="font-bold text-dark-DEFAULT">{title}</p>
                  <p className="mt-1 text-sm text-dark-light">{description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(userPreferences[key])}
                  onChange={(event) => updateUserPreferenceField(key, event.target.checked)}
                  className="mt-1 h-5 w-5 accent-primary-500"
                />
              </label>
            ))}

            <button
              onClick={() => saveSettings({ user_preferences: userPreferences }, 'Preferencias actualizadas')}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
            >
              <Save className="h-5 w-5" />
              <span>{loadingKey === 'Preferencias actualizadas' ? 'Guardando...' : 'Guardar notificaciones'}</span>
            </button>
          </div>
        )}

        {activeTab === 'facturacion' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Moneda</label>
                <select value={companySettings.currency} onChange={(event) => updateCompanySettingField('currency', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="RD$">RD$</option>
                  <option value="USD">$ USD</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Tasa ITBIS por defecto</label>
                <input type="number" min="0" max="100" step="0.01" value={companySettings.tax_rate} onChange={(event) => updateCompanySettingField('tax_rate', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Dias de credito</label>
                <input type="number" min="0" max="365" value={companySettings.payment_terms_days} onChange={(event) => updateCompanySettingField('payment_terms_days', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Notas por defecto</label>
              <textarea value={companySettings.default_invoice_notes} onChange={(event) => updateCompanySettingField('default_invoice_notes', event.target.value)} rows={3} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Pie de factura</label>
              <textarea value={companySettings.invoice_footer} onChange={(event) => updateCompanySettingField('invoice_footer', event.target.value)} rows={4} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <button
              onClick={() => saveSettings({ company_id: selectedCompanyId, company_settings: companySettings }, 'Ajustes de facturacion actualizados')}
              disabled={!selectedCompanyId}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-5 w-5" />
              <span>{loadingKey === 'Ajustes de facturacion actualizados' ? 'Guardando...' : 'Guardar facturacion'}</span>
            </button>
          </div>
        )}

        {activeTab === 'apariencia' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Tema</label>
                <select value={userPreferences.theme} onChange={(event) => updateUserPreferenceField('theme', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="light">Light</option>
                  <option value="system">System</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Densidad</label>
                <select value={userPreferences.density} onChange={(event) => updateUserPreferenceField('density', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Formato de fecha</label>
                <select value={userPreferences.date_format} onChange={(event) => updateUserPreferenceField('date_format', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="dd/mm/yyyy">DD/MM/YYYY</option>
                  <option value="mm/dd/yyyy">MM/DD/YYYY</option>
                  <option value="yyyy-mm-dd">YYYY-MM-DD</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Idioma</label>
                <select value={userPreferences.language} onChange={(event) => updateUserPreferenceField('language', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="es-DO">Espanol (DO)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
            </div>

            {[
              ['sidebar_collapsed', 'Sidebar plegado por defecto'],
              ['reduce_motion', 'Reducir animaciones'],
              ['show_dashboard_totals', 'Mostrar totales en dashboard'],
            ].map(([key, label]) => (
              <label key={key} className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                <span className="font-semibold text-dark-DEFAULT">{label}</span>
                <input type="checkbox" checked={Boolean(userPreferences[key])} onChange={(event) => updateUserPreferenceField(key, event.target.checked)} className="h-5 w-5 accent-primary-500" />
              </label>
            ))}

            <button
              onClick={() => saveSettings({ user_preferences: userPreferences }, 'Apariencia actualizada')}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600"
            >
              <Palette className="h-5 w-5" />
              <span>{loadingKey === 'Apariencia actualizada' ? 'Aplicando...' : 'Guardar apariencia'}</span>
            </button>
          </div>
        )}

        {activeTab === 'email' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Reply-To</label>
                <input type="email" value={companySettings.email_reply_to} onChange={(event) => updateCompanySettingField('email_reply_to', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">CC</label>
                <input type="email" value={companySettings.email_cc} onChange={(event) => updateCompanySettingField('email_cc', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Firma de email</label>
              <textarea value={companySettings.email_signature} onChange={(event) => updateCompanySettingField('email_signature', event.target.value)} rows={4} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            {[
              ['auto_send_invoice', 'Enviar factura automaticamente'],
              ['attach_pdf_to_email', 'Adjuntar PDF al correo'],
              ['send_payment_receipt', 'Enviar recibo al registrar pago'],
            ].map(([key, label]) => (
              <label key={key} className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                <span className="font-semibold text-dark-DEFAULT">{label}</span>
                <input type="checkbox" checked={Boolean(companySettings[key])} onChange={(event) => updateCompanySettingField(key, event.target.checked)} className="h-5 w-5 accent-primary-500" />
              </label>
            ))}

            <button
              onClick={() => saveSettings({ company_id: selectedCompanyId, company_settings: companySettings }, 'Ajustes de email actualizados')}
              disabled={!selectedCompanyId}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Mail className="h-5 w-5" />
              <span>{loadingKey === 'Ajustes de email actualizados' ? 'Guardando...' : 'Guardar email'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
