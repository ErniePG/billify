import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Building2,
  Camera,
  CreditCard,
  Download,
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

import { useCompanyScope } from '../../hooks/useCompanyScope'
import { configuracionApi } from '../../hooks/useApi'
import { useAuthStore } from '../../store/authStore'
import {
  DEFAULT_USER_PREFERENCES,
  applyUserPreferences,
  getStoredUserPreferences,
  saveAndApplyUserPreferences,
} from '../../utils/userPreferences'
import {
  COMPANY_CURRENCY_OPTIONS,
  DEFAULT_COMPANY_SETTINGS,
  getStoredCompanySettings,
  normalizeCompanySettings,
  persistCompanySettings,
} from '../../utils/companySettings'
import { getEmailValidationMessage } from '../../utils/validators'
import {
  ALL_COMPANY_ROLES,
  DEFAULT_MODULE_RULES,
  DEFAULT_PERMISSION_RULES,
  MODULE_LABELS,
  PERMISSION_LABELS,
  formatWorkspaceRoleLabel,
} from '../../utils/companyPermissions'
import { extractImageFileFromInput } from '../../utils/fileUploads'
import { OVERDUE_POLICY_OPTIONS } from '../../utils/invoiceTerms'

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

const tabs = [
  { id: 'perfil', label: 'Perfil', icon: User },
  { id: 'seguridad', label: 'Seguridad', icon: Shield },
  { id: 'notificaciones', label: 'Notificaciones', icon: Bell },
  { id: 'facturacion', label: 'Facturacion', icon: FileText },
  { id: 'permisos', label: 'Permisos', icon: Lock },
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'email', label: 'Email', icon: Mail },
  { id: 'respaldo', label: 'Respaldo', icon: Download },
]

const checkboxCardClass = 'rounded-xl border-2 border-primary-500/20 bg-primary-50 p-4'

export default function ConfiguracionPage() {
  const { user, updateAvatar, updatePassword, updateProfile } = useAuthStore()
  const {
    companies,
    activeCompany,
    activeCompanyId: selectedCompanyId,
    activeCompanyRoleLabel,
    can,
    isSuperAdmin,
  } = useCompanyScope()

  const [activeTab, setActiveTab] = useState('perfil')
  const [userPreferences, setUserPreferences] = useState(getStoredUserPreferences())
  const [companySettings, setCompanySettings] = useState({ ...DEFAULT_COMPANY_SETTINGS })
  const [companySettingErrors, setCompanySettingErrors] = useState({})
  const [settingsMeta, setSettingsMeta] = useState({ user_persisted: true, company_persisted: true })
  const [avatarPreview, setAvatarPreview] = useState(null)
  const [showPassword, setShowPassword] = useState(false)
  const [loadingKey, setLoadingKey] = useState('')
  const canManageCompanySettings = can('manage_settings') || isSuperAdmin

  const roleLabel = useMemo(() => {
    const labels = {
      admin: 'Administrador',
      contador: 'Contador',
      cajero: 'Cajero',
      user: 'Usuario',
    }
    const rawRole = user?.roles?.name || user?.role?.name || user?.role
    return labels[rawRole] || rawRole || 'Usuario'
  }, [user])
  const roleOptions = useMemo(
    () => ALL_COMPANY_ROLES.map((role) => ({
      value: role,
      label: formatWorkspaceRoleLabel(role),
    })),
    []
  )

  const visibleTabs = useMemo(
    () =>
      tabs.filter((tab) => {
        if (['facturacion', 'permisos', 'email', 'respaldo'].includes(tab.id)) {
          return canManageCompanySettings && companies.length > 0
        }
        return true
      }),
    [canManageCompanySettings, companies.length]
  )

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
    if (!visibleTabs.some((tab) => tab.id === activeTab)) {
      setActiveTab('perfil')
    }
  }, [activeTab, visibleTabs])

  useEffect(() => {
    const loadPreferences = async () => {
      const localUserPreferences = getStoredUserPreferences()
      const localCompanySettings = selectedCompanyId
        ? getStoredCompanySettings(selectedCompanyId)
        : { ...DEFAULT_COMPANY_SETTINGS }

      setUserPreferences(localUserPreferences)
      setCompanySettings(localCompanySettings)
      setCompanySettingErrors({})
      applyUserPreferences(localUserPreferences)

      try {
        const result = await configuracionApi.getPreferences(selectedCompanyId)
        if (!result.success) throw new Error(result.error || 'Error loading settings')

        const backendUserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          ...(result.data?.user_preferences || {}),
        }
        const backendCompanySettings = normalizeCompanySettings(result.data?.company_settings || {})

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
    if (payload.company_settings && !canManageCompanySettings) {
      toast.error('Tu rol actual no puede editar la configuracion operativa de esta empresa')
      return
    }

    if (payload.company_settings) {
      const nextEmailErrors = {}

      for (const fieldKey of ['email_reply_to', 'email_cc']) {
        const emailError = getEmailValidationMessage(payload.company_settings[fieldKey])
        if (emailError) {
          nextEmailErrors[fieldKey] = emailError
        }
      }

      setCompanySettingErrors((current) => ({
        ...current,
        email_reply_to: nextEmailErrors.email_reply_to || '',
        email_cc: nextEmailErrors.email_cc || '',
      }))

      const firstEmailError = nextEmailErrors.email_reply_to || nextEmailErrors.email_cc
      if (firstEmailError) {
        toast.error(firstEmailError)
        return
      }
    }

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
        const nextCompanySettings = normalizeCompanySettings(
          result.data?.company_settings || payload.company_settings
        )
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
        setCompanySettings((current) => normalizeCompanySettings({ ...current, ...payload.company_settings }))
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
    const { file, error } = extractImageFileFromInput(event, {
      maxSizeMb: 2,
      tooLargeMessage: 'La imagen no puede superar 2MB',
    })

    if (error) {
      toast.error(error)
      return
    }

    if (!file) return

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
    if ((key === 'email_reply_to' || key === 'email_cc') && companySettingErrors[key]) {
      setCompanySettingErrors((current) => ({ ...current, [key]: '' }))
    }
  }

  const toggleSupportedCurrency = (currencyCode) => {
    setCompanySettings((current) => {
      const currentBaseCurrency = current.currency
      const currentCurrencies = Array.isArray(current.supported_currencies)
        ? current.supported_currencies
        : [currentBaseCurrency]

      const nextCurrencies = currentCurrencies.includes(currencyCode)
        ? currentCurrencies.filter((item) => item !== currencyCode || item === currentBaseCurrency)
        : [...currentCurrencies, currencyCode]

      return normalizeCompanySettings({
        ...current,
        supported_currencies: nextCurrencies,
      })
    })
  }

  const handleBaseCurrencyChange = (nextCurrency) => {
    setCompanySettings((current) =>
      normalizeCompanySettings({
        ...current,
        currency: nextCurrency,
        supported_currencies: [
          nextCurrency,
          ...(current.supported_currencies || []).filter((currency) => currency !== nextCurrency),
        ],
      })
    )
  }

  const updateExchangeRate = (currencyCode, value) => {
    setCompanySettings((current) =>
      normalizeCompanySettings({
        ...current,
        exchange_rates: {
          ...(current.exchange_rates || {}),
          [currencyCode]: value,
        },
      })
    )
  }

  const togglePermissionRole = (scope, key, role) => {
    setCompanySettings((current) => {
      const currentOverrides = current.permission_overrides || {
        modules: DEFAULT_MODULE_RULES,
        permissions: DEFAULT_PERMISSION_RULES,
      }
      const currentRoles = currentOverrides?.[scope]?.[key] || []
      const nextRoles = currentRoles.includes(role)
        ? currentRoles.filter((item) => item !== role)
        : [...currentRoles, role]

      return normalizeCompanySettings({
        ...current,
        permission_overrides: {
          ...currentOverrides,
          [scope]: {
            ...currentOverrides[scope],
            [key]: nextRoles,
          },
        },
      })
    })
  }

  const handleBackupDownload = async () => {
    if (!selectedCompanyId) {
      toast.error('Selecciona una empresa primero')
      return
    }

    setLoadingKey('backup')
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(configuracionApi.downloadBackupUrl(selectedCompanyId), {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!response.ok) {
        let errorMessage = 'No se pudo descargar el respaldo'
        try {
          const data = await response.json()
          errorMessage = data.error || errorMessage
        } catch {
          // noop
        }
        throw new Error(errorMessage)
      }

      const disposition = response.headers.get('Content-Disposition') || ''
      const fileNameMatch = disposition.match(/filename="?([^"]+)"?/)
      const fileName = fileNameMatch?.[1] || `billify-backup-${selectedCompanyId}.json`
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      link.click()
      window.URL.revokeObjectURL(url)
      toast.success('Respaldo descargado')
    } catch (error) {
      console.error('Error downloading company backup:', error)
      toast.error(error.message || 'No se pudo descargar el respaldo')
    } finally {
      setLoadingKey('')
    }
  }
  const avatarUrl = avatarPreview || user?.avatar_url || null
  const initials = `${user?.first_name?.[0] || user?.email?.[0] || 'U'}${user?.last_name?.[0] || ''}`.toUpperCase()
  const avatarUploading = loadingKey === 'avatar'

  return (
    <div className="space-y-6">
      <div className="relative">
        <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-primary-500 via-accent-light to-primary-500" />
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Configuracion</h1>
          <p className="mt-2 text-dark-light">Ajusta tu perfil, preferencias y la configuracion operativa de la empresa activa.</p>
        </div>
      </div>

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-2 shadow-md">
        <div className="flex gap-2 overflow-x-auto">
          {visibleTabs.map((tab) => (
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

      {companies.length > 0 && ['facturacion', 'email', 'respaldo'].includes(activeTab) && (
        <div className="rounded-xl border border-primary-500/15 bg-primary-50/80 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 text-primary-500" />
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Empresa activa global</p>
              <p className="mt-2 font-bold text-dark-DEFAULT">
                {activeCompany?.trade_name || activeCompany?.legal_name || 'Sin empresa'}
              </p>
              <p className="mt-1 text-sm text-dark-light">
                Estas editando la configuracion de esta empresa. Si necesitas otra, cambiala desde el selector global del layout.
              </p>
            </div>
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
                <label htmlFor="avatar-upload" className={`absolute bottom-0 right-0 rounded-full bg-dark-DEFAULT p-2 text-primary-500 transition ${avatarUploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-dark-light'}`}> 
                  <Camera className="h-4 w-4" />
                  <input id="avatar-upload" type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} disabled={avatarUploading} />
                </label>
              </div>
              <div className="flex-1">
                <p className="text-lg font-bold text-dark-DEFAULT">{user?.email}</p>
                <p className="text-sm text-dark-light">Rol global: {roleLabel}</p>
                <p className="mt-1 text-sm text-dark-light">
                  Rol en empresa activa: {companies.length > 0 ? activeCompanyRoleLabel : 'Sin empresa activa'}
                </p>
                {activeCompany ? (
                  <p className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary-700">
                    {activeCompany.legal_name} - {activeCompanyRoleLabel}
                  </p>
                ) : null}
                <label htmlFor="avatar-upload" className={`mt-3 inline-flex items-center gap-2 rounded-lg bg-primary-500 px-4 py-2 font-bold text-dark-DEFAULT transition ${avatarUploading ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-primary-600'}`}> 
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
                <select value={companySettings.currency} onChange={(event) => handleBaseCurrencyChange(event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  {COMPANY_CURRENCY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Tasa ITBIS por defecto</label>
                <input type="number" min="0" max="100" step="0.01" value={companySettings.tax_rate} onChange={(event) => updateCompanySettingField('tax_rate', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Dias de credito por defecto</label>
                <input type="number" min="0" max="365" value={companySettings.payment_terms_days} onChange={(event) => updateCompanySettingField('payment_terms_days', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Politica al vencerse</label>
                <select value={companySettings.default_overdue_policy} onChange={(event) => updateCompanySettingField('default_overdue_policy', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  {OVERDUE_POLICY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-sm leading-6 text-dark-light">
                  {OVERDUE_POLICY_OPTIONS.find((option) => option.value === companySettings.default_overdue_policy)?.description}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-white p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <CreditCard className="mt-0.5 h-5 w-5 text-primary-600" />
                <div className="w-full">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Multi-moneda y equivalencias</p>
                  <p className="mt-2 text-sm leading-6 text-dark-light">
                    Define las monedas habilitadas para emitir facturas y la equivalencia contra la moneda base de la empresa.
                  </p>

                  <div className="mt-4 grid gap-4 md:grid-cols-3">
                    {COMPANY_CURRENCY_OPTIONS.map((option) => {
                      const isBase = option.value === companySettings.currency
                      const isEnabled = (companySettings.supported_currencies || []).includes(option.value)

                      return (
                        <label
                          key={option.value}
                          className="flex items-center justify-between gap-4 rounded-xl border border-secondary-300 bg-secondary-50 px-4 py-3"
                        >
                          <div>
                            <p className="font-semibold text-dark-DEFAULT">{option.label}</p>
                            <p className="text-xs text-dark-light">
                              {isBase ? 'Moneda base de la empresa' : 'Disponible para facturar'}
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={isEnabled}
                            disabled={isBase}
                            onChange={() => toggleSupportedCurrency(option.value)}
                            className="h-5 w-5 accent-primary-500"
                          />
                        </label>
                      )
                    })}
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    {(companySettings.supported_currencies || [])
                      .filter((currencyCode) => currencyCode !== companySettings.currency)
                      .map((currencyCode) => (
                        <div key={currencyCode} className="rounded-xl border border-secondary-300 bg-secondary-50 p-4">
                          <label className="mb-2 block text-sm font-semibold text-dark-light">
                            1 {currencyCode} = ? {companySettings.currency}
                          </label>
                          <input
                            type="number"
                            min="0.0001"
                            step="0.0001"
                            value={companySettings.exchange_rates?.[currencyCode] || 1}
                            onChange={(event) => updateExchangeRate(currencyCode, event.target.value)}
                            className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                          />
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Retencion por defecto (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={companySettings.default_retention_rate}
                  onChange={(event) => updateCompanySettingField('default_retention_rate', event.target.value)}
                  className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <label className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                <div>
                  <p className="font-semibold text-dark-DEFAULT">Permitir clientes exentos</p>
                  <p className="mt-1 text-sm text-dark-light">
                    Activa reglas de exencion fiscal y retencion por perfil de cliente.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(companySettings.allow_tax_exempt_customers)}
                  onChange={(event) => updateCompanySettingField('allow_tax_exempt_customers', event.target.checked)}
                  className="h-5 w-5 accent-primary-500"
                />
              </label>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Notas por defecto</label>
              <textarea value={companySettings.default_invoice_notes} onChange={(event) => updateCompanySettingField('default_invoice_notes', event.target.value)} rows={3} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Pie de factura</label>
              <textarea value={companySettings.invoice_footer} onChange={(event) => updateCompanySettingField('invoice_footer', event.target.value)} rows={4} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <div className="flex items-start gap-3">
                <CreditCard className="mt-0.5 h-5 w-5 text-primary-600" />
                <div className="flex-1">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Cobros online con Stripe</p>
                  <p className="mt-2 text-sm leading-6 text-dark-light">
                    Stripe encaja en Billify como portal de cobro de facturas pendientes: el cliente abre el enlace publico o el QR, ve la factura validada y paga en un checkout seguro.
                  </p>
                  <p className="mt-2 text-sm leading-6 text-dark-light">
                    La clave secreta y el webhook no se guardan aqui por seguridad. Se configuran en <strong>backend/.env</strong> con <strong>STRIPE_SECRET_KEY</strong> y, recomendado, <strong>STRIPE_WEBHOOK_SECRET</strong>.
                  </p>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                      <span className="font-semibold text-dark-DEFAULT">Activar Stripe para esta empresa</span>
                      <input type="checkbox" checked={Boolean(companySettings.stripe_enabled)} onChange={(event) => updateCompanySettingField('stripe_enabled', event.target.checked)} className="h-5 w-5 accent-primary-500" />
                    </label>
                    <label className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                      <span className="font-semibold text-dark-DEFAULT">Permitir cobro online de facturas</span>
                      <input type="checkbox" checked={Boolean(companySettings.stripe_collect_invoice_payments)} onChange={(event) => updateCompanySettingField('stripe_collect_invoice_payments', event.target.checked)} className="h-5 w-5 accent-primary-500" />
                    </label>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-dark-light">Statement descriptor</label>
                      <input type="text" maxLength={22} value={companySettings.stripe_statement_descriptor || ''} onChange={(event) => updateCompanySettingField('stripe_statement_descriptor', event.target.value)} placeholder="BILLIFY STORE" className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                      <p className="mt-2 text-xs text-dark-light">Opcional. Aparece en el cargo de Stripe si cumple sus reglas.</p>
                    </div>
                    <div className="rounded-xl border border-secondary-300 bg-white px-4 py-3 text-sm">
                      <p className="font-bold text-dark-DEFAULT">Secret key</p>
                      <p className={settingsMeta.stripe_secret_configured ? 'mt-1 text-emerald-700' : 'mt-1 text-amber-700'}>
                        {settingsMeta.stripe_secret_configured ? 'Configurada' : 'Pendiente'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-secondary-300 bg-white px-4 py-3 text-sm">
                      <p className="font-bold text-dark-DEFAULT">Webhook</p>
                      <p className={settingsMeta.stripe_webhook_configured ? 'mt-1 text-emerald-700' : 'mt-1 text-amber-700'}>
                        {settingsMeta.stripe_webhook_configured ? 'Configurado' : 'Recomendado'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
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

        {activeTab === 'permisos' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Matriz operativa por empresa</p>
              <p className="mt-2 text-sm leading-6 text-dark-light">
                Ajusta quien puede entrar a cada modulo y quien puede ejecutar acciones sensibles dentro de la empresa activa.
              </p>
            </div>

            <div className="rounded-2xl border border-secondary-300 bg-white shadow-sm">
              <div className="border-b border-secondary-200 px-5 py-4">
                <h3 className="text-lg font-bold text-dark-DEFAULT">Acceso por modulo</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-secondary-200 bg-secondary-50">
                      <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-[0.16em] text-dark-light">Modulo</th>
                      {roleOptions.map((role) => (
                        <th key={role.value} className="px-4 py-3 text-center text-xs font-black uppercase tracking-[0.16em] text-dark-light">
                          {role.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(DEFAULT_MODULE_RULES).map((moduleKey) => (
                      <tr key={moduleKey} className="border-b border-secondary-100 last:border-b-0">
                        <td className="px-4 py-4 font-semibold text-dark-DEFAULT">{MODULE_LABELS[moduleKey] || moduleKey}</td>
                        {roleOptions.map((role) => {
                          const checked = companySettings.permission_overrides?.modules?.[moduleKey]?.includes(role.value)
                          return (
                            <td key={role.value} className="px-4 py-4 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(checked)}
                                onChange={() => togglePermissionRole('modules', moduleKey, role.value)}
                                className="h-5 w-5 accent-primary-500"
                              />
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-secondary-300 bg-white shadow-sm">
              <div className="border-b border-secondary-200 px-5 py-4">
                <h3 className="text-lg font-bold text-dark-DEFAULT">Permisos de accion</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-secondary-200 bg-secondary-50">
                      <th className="px-4 py-3 text-left text-xs font-black uppercase tracking-[0.16em] text-dark-light">Permiso</th>
                      {roleOptions.map((role) => (
                        <th key={role.value} className="px-4 py-3 text-center text-xs font-black uppercase tracking-[0.16em] text-dark-light">
                          {role.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.keys(DEFAULT_PERMISSION_RULES).map((permissionKey) => (
                      <tr key={permissionKey} className="border-b border-secondary-100 last:border-b-0">
                        <td className="px-4 py-4 font-semibold text-dark-DEFAULT">
                          {PERMISSION_LABELS[permissionKey] || permissionKey}
                        </td>
                        {roleOptions.map((role) => {
                          const checked = companySettings.permission_overrides?.permissions?.[permissionKey]?.includes(role.value)
                          return (
                            <td key={role.value} className="px-4 py-4 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(checked)}
                                onChange={() => togglePermissionRole('permissions', permissionKey, role.value)}
                                className="h-5 w-5 accent-primary-500"
                              />
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <button
              onClick={() => saveSettings({ company_id: selectedCompanyId, company_settings: companySettings }, 'Permisos actualizados')}
              disabled={!selectedCompanyId}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Save className="h-5 w-5" />
              <span>{loadingKey === 'Permisos actualizados' ? 'Guardando...' : 'Guardar permisos'}</span>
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

        {activeTab === 'respaldo' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Exportacion centralizada</p>
              <p className="mt-3 text-sm leading-6 text-dark-light">
                Descarga un respaldo JSON del tenant activo con empresa, miembros, configuracion, sucursales,
                secuencias, clientes, productos, facturas, items, pagos, reportes e historial operativo.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {[
                'Empresa y configuracion operativa',
                'Miembros, sucursales y numeracion',
                'Clientes, productos y facturas',
                'Pagos, reportes e historial de auditoria',
              ].map((item) => (
                <div key={item} className="rounded-xl border-2 border-primary-500/20 bg-white p-4">
                  <p className="font-semibold text-dark-DEFAULT">{item}</p>
                </div>
              ))}
            </div>

            <button
              onClick={handleBackupDownload}
              disabled={!selectedCompanyId}
              className="inline-flex items-center gap-2 rounded-xl bg-primary-500 px-6 py-3 font-bold text-dark-DEFAULT transition hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-5 w-5" />
              <span>{loadingKey === 'backup' ? 'Preparando respaldo...' : 'Descargar respaldo JSON'}</span>
            </button>
          </div>
        )}

        {activeTab === 'email' && (
          <div className="space-y-6">
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-800">Como funciona el envio</p>
              <p className="mt-2 leading-6">
                La factura se envia al correo del cliente registrado en la factura.
                Los campos <strong>Reply-To</strong>, <strong>CC</strong> y la firma solo personalizan el mensaje.
              </p>
              <p className="mt-2 leading-6">
                La cuenta que realmente envia el correo se configura en <strong>backend/.env</strong> con
                <strong> MAIL_SERVER</strong>, <strong>MAIL_PORT</strong>, <strong>MAIL_USERNAME</strong>,
                <strong> MAIL_PASSWORD</strong> y, si quieres, <strong>MAIL_DEFAULT_SENDER</strong>.
              </p>
              <p className="mt-2 leading-6">
                Si usas Gmail, activa la verificacion en dos pasos y genera una <strong>App Password</strong>;
                ese valor es el que debes colocar en <strong>MAIL_PASSWORD</strong>, no tu contrasena normal.
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">Reply-To</label>
                <input type="text" value={companySettings.email_reply_to} onChange={(event) => updateCompanySettingField('email_reply_to', event.target.value)} inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false} className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${companySettingErrors.email_reply_to ? 'border-red-500' : 'border-secondary-300'}`} />
                {companySettingErrors.email_reply_to ? <p className="mt-1 text-sm font-semibold text-red-600">{companySettingErrors.email_reply_to}</p> : null}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">CC</label>
                <input type="text" value={companySettings.email_cc} onChange={(event) => updateCompanySettingField('email_cc', event.target.value)} inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false} className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${companySettingErrors.email_cc ? 'border-red-500' : 'border-secondary-300'}`} />
                {companySettingErrors.email_cc ? <p className="mt-1 text-sm font-semibold text-red-600">{companySettingErrors.email_cc}</p> : null}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">Firma de email</label>
              <textarea value={companySettings.email_signature} onChange={(event) => updateCompanySettingField('email_signature', event.target.value)} rows={4} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Plantilla de factura</p>
              <div className="mt-4 grid gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">Asunto</label>
                  <input value={companySettings.invoice_email_subject_template} onChange={(event) => updateCompanySettingField('invoice_email_subject_template', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">Mensaje inicial</label>
                  <textarea value={companySettings.invoice_email_message_template} onChange={(event) => updateCompanySettingField('invoice_email_message_template', event.target.value)} rows={6} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">Plantilla de recibo de pago</p>
              <div className="mt-4 grid gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">Asunto</label>
                  <input value={companySettings.payment_receipt_subject_template} onChange={(event) => updateCompanySettingField('payment_receipt_subject_template', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">Mensaje inicial</label>
                  <textarea value={companySettings.payment_receipt_message_template} onChange={(event) => updateCompanySettingField('payment_receipt_message_template', event.target.value)} rows={6} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <p className="text-xs leading-5 text-dark-light">
                  Variables disponibles: <strong>{'{{customer_name}}'}</strong>, <strong>{'{{company_name}}'}</strong>, <strong>{'{{invoice_number}}'}</strong>, <strong>{'{{due_date}}'}</strong>, <strong>{'{{total}}'}</strong>, <strong>{'{{amount_paid}}'}</strong>, <strong>{'{{pending_balance}}'}</strong>, <strong>{'{{verification_url}}'}</strong> y <strong>{'{{verification_code}}'}</strong>.
                </p>
              </div>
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






