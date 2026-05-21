import { useEffect, useMemo, useRef, useState } from 'react'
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
import { ITBIS_RATE_OPTIONS, normalizeItbisRate } from '../../utils/taxOptions'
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
  { id: 'perfil', icon: User },
  { id: 'seguridad', icon: Shield },
  { id: 'notificaciones', icon: Bell },
  { id: 'facturacion', icon: FileText },
  { id: 'permisos', icon: Lock },
  { id: 'apariencia', icon: Palette },
  { id: 'email', icon: Mail },
  { id: 'respaldo', icon: Download },
]

const checkboxCardClass = 'rounded-xl border-2 border-primary-500/20 bg-primary-50 p-4'
const SETTINGS_TAB_LABELS = {
  perfil: { es: 'Perfil', en: 'Profile' },
  seguridad: { es: 'Seguridad', en: 'Security' },
  notificaciones: { es: 'Notificaciones', en: 'Notifications' },
  facturacion: { es: 'Facturacion', en: 'Billing' },
  permisos: { es: 'Permisos', en: 'Permissions' },
  apariencia: { es: 'Apariencia', en: 'Appearance' },
  email: { es: 'Email', en: 'Email' },
  respaldo: { es: 'Respaldo', en: 'Backup' },
}

const MODULE_DESCRIPTIONS = {
  dashboard: {
    es: 'Resumen general con indicadores y actividad reciente.',
    en: 'General overview with metrics and recent activity.',
  },
  facturas: {
    es: 'Crear, ver y dar seguimiento a facturas.',
    en: 'Create, review, and follow up on invoices.',
  },
  pagos: {
    es: 'Registrar cobros y revisar balances pendientes.',
    en: 'Record payments and review outstanding balances.',
  },
  clientes: {
    es: 'Gestionar la cartera de clientes y sus datos.',
    en: 'Manage the customer base and their details.',
  },
  productos: {
    es: 'Administrar productos, servicios y catalogo.',
    en: 'Manage products, services, and catalog items.',
  },
  reportes: {
    es: 'Consultar cortes, analiticas y descargas.',
    en: 'Access reports, analytics, and downloads.',
  },
  empresas: {
    es: 'Editar empresa, sucursales y estructura.',
    en: 'Edit company, branches, and structure.',
  },
  configuracion: {
    es: 'Entrar a preferencias y ajustes operativos.',
    en: 'Open preferences and operating settings.',
  },
  usuarios: {
    es: 'Gestionar usuarios del sistema.',
    en: 'Manage system users.',
  },
}

const PERMISSION_DESCRIPTIONS = {
  manage_company: {
    es: 'Editar datos base de la empresa.',
    en: 'Edit the company basic information.',
  },
  manage_members: {
    es: 'Invitar, cambiar roles o quitar miembros.',
    en: 'Invite, change roles, or remove members.',
  },
  manage_branches: {
    es: 'Crear y administrar sucursales.',
    en: 'Create and manage branches.',
  },
  manage_settings: {
    es: 'Cambiar facturacion, correo, permisos y apariencia.',
    en: 'Change billing, email, permissions, and appearance.',
  },
  view_reports: {
    es: 'Entrar al area de reportes.',
    en: 'Open the reports area.',
  },
  manage_reports: {
    es: 'Generar y descargar reportes.',
    en: 'Generate and download reports.',
  },
  view_payments: {
    es: 'Consultar pagos y cuentas por cobrar.',
    en: 'Review payments and receivables.',
  },
  manage_payments: {
    es: 'Registrar cobros o aplicar pagos.',
    en: 'Register collections or apply payments.',
  },
  view_invoices: {
    es: 'Ver listado y detalle de facturas.',
    en: 'View invoice list and details.',
  },
  create_invoice: {
    es: 'Crear facturas nuevas.',
    en: 'Create new invoices.',
  },
  manage_credit_notes: {
    es: 'Emitir notas de credito o debito.',
    en: 'Issue credit or debit notes.',
  },
  void_invoice: {
    es: 'Anular facturas existentes.',
    en: 'Void existing invoices.',
  },
  view_customers: {
    es: 'Consultar clientes.',
    en: 'View customers.',
  },
  manage_customers: {
    es: 'Crear y editar clientes.',
    en: 'Create and edit customers.',
  },
  view_products: {
    es: 'Consultar el catalogo.',
    en: 'View the catalog.',
  },
  manage_products: {
    es: 'Crear, editar o eliminar productos.',
    en: 'Create, edit, or delete products.',
  },
}

const PERMISSION_GROUPS = [
  ['Operacion comercial', 'Sales operations', ['view_invoices', 'create_invoice', 'void_invoice', 'manage_credit_notes']],
  ['Cobros y cartera', 'Collections and receivables', ['view_payments', 'manage_payments']],
  ['Clientes y catalogo', 'Customers and catalog', ['view_customers', 'manage_customers', 'view_products', 'manage_products']],
  ['Empresa y control', 'Company and control', ['manage_company', 'manage_members', 'manage_branches', 'manage_settings', 'view_reports', 'manage_reports']],
]

const EMAIL_TEMPLATE_TOKENS = [
  { token: '{{customer_name}}', es: 'Nombre del cliente', en: 'Customer name', sample: 'Maria Perez' },
  { token: '{{company_name}}', es: 'Nombre de tu empresa', en: 'Your company name', sample: 'Dealer Prime' },
  { token: '{{invoice_number}}', es: 'Numero de factura', en: 'Invoice number', sample: 'B01-00000018' },
  { token: '{{due_date}}', es: 'Fecha de vencimiento', en: 'Due date', sample: '30/04/2026' },
  { token: '{{total}}', es: 'Total de la factura', en: 'Invoice total', sample: 'RD$ 18,500.00' },
  { token: '{{amount_paid}}', es: 'Monto pagado', en: 'Amount paid', sample: 'RD$ 7,500.00' },
  { token: '{{pending_balance}}', es: 'Balance pendiente', en: 'Pending balance', sample: 'RD$ 11,000.00' },
  { token: '{{verification_url}}', es: 'Enlace publico de la factura', en: 'Public invoice link', sample: 'https://billify.app/verificar/factura/18/ABCD1234' },
  { token: '{{verification_code}}', es: 'Codigo de verificacion', en: 'Verification code', sample: 'ABCD1234' },
]

const renderTemplatePreview = (template, tokens) => String(template || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (match) => {
  const found = tokens.find((item) => item.token.toLowerCase() === match.toLowerCase())
  return found?.sample || match
})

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
  const [selectedPermissionRole, setSelectedPermissionRole] = useState(ALL_COMPANY_ROLES[0])
  const [loadingKey, setLoadingKey] = useState('')
  const invoiceSubjectRef = useRef(null)
  const invoiceMessageRef = useRef(null)
  const paymentSubjectRef = useRef(null)
  const paymentMessageRef = useRef(null)
  const canManageCompanySettings = can('manage_settings') || isSuperAdmin
  const isEnglish = userPreferences.language === 'en-US'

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
  const selectedRoleLabel = roleOptions.find((role) => role.value === selectedPermissionRole)?.label || selectedPermissionRole
  const permissionRoleSummaries = useMemo(
    () =>
      roleOptions.map((role) => {
        const enabledModules = Object.keys(DEFAULT_MODULE_RULES).filter((moduleKey) => (
          companySettings.permission_overrides?.modules?.[moduleKey] || []
        ).includes(role.value)).length
        const enabledPermissions = Object.keys(DEFAULT_PERMISSION_RULES).filter((permissionKey) => (
          companySettings.permission_overrides?.permissions?.[permissionKey] || []
        ).includes(role.value)).length

        return {
          ...role,
          enabledModules,
          enabledPermissions,
        }
      }),
    [companySettings.permission_overrides, roleOptions]
  )
  const emailPreviewTokens = useMemo(
    () => EMAIL_TEMPLATE_TOKENS.map((item) => ({
      ...item,
      sample: item.token === '{{company_name}}'
        ? (activeCompany?.trade_name || activeCompany?.legal_name || item.sample)
        : item.sample,
    })),
    [activeCompany]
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
    setUserPreferences((current) => {
      const nextPreferences = { ...current, [key]: value }
      applyUserPreferences(nextPreferences)
      window.dispatchEvent(new CustomEvent('billify:user-preferences', { detail: nextPreferences }))
      return nextPreferences
    })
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

  const insertTokenInTemplateField = (fieldKey, token, fieldRef = null) => {
    setCompanySettings((current) => {
      const currentValue = String(current[fieldKey] || '')
      const element = fieldRef?.current

      if (!element || typeof element.selectionStart !== 'number' || typeof element.selectionEnd !== 'number') {
        return {
          ...current,
          [fieldKey]: currentValue ? `${currentValue}${token}` : token,
        }
      }

      const start = element.selectionStart
      const end = element.selectionEnd
      const nextValue = `${currentValue.slice(0, start)}${token}${currentValue.slice(end)}`

      window.requestAnimationFrame(() => {
        element.focus()
        const cursor = start + token.length
        element.setSelectionRange(cursor, cursor)
      })

      return {
        ...current,
        [fieldKey]: nextValue,
      }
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
          <h1 className="text-3xl font-bold text-dark-DEFAULT">{isEnglish ? 'Settings' : 'Configuracion'}</h1>
          <p className="mt-2 text-dark-light">
            {isEnglish
              ? 'Adjust your profile, preferences, and operating setup for the active company.'
              : 'Ajusta tu perfil, preferencias y la configuracion operativa de la empresa activa.'}
          </p>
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
              <span>{SETTINGS_TAB_LABELS[tab.id]?.[isEnglish ? 'en' : 'es'] || tab.id}</span>
            </button>
          ))}
        </div>
      </div>

      {companies.length > 0 && ['facturacion', 'email', 'respaldo'].includes(activeTab) && (
        <div className="rounded-xl border border-primary-500/15 bg-primary-50/80 p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <Building2 className="mt-0.5 h-5 w-5 text-primary-500" />
            <div>
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Active company' : 'Empresa activa global'}</p>
              <p className="mt-2 font-bold text-dark-DEFAULT">
                {activeCompany?.trade_name || activeCompany?.legal_name || (isEnglish ? 'No company selected' : 'Sin empresa')}
              </p>
              <p className="mt-1 text-sm text-dark-light">
                {isEnglish
                  ? 'You are editing this company. If you need another one, switch it from the global selector in the layout.'
                  : 'Estas editando la configuracion de esta empresa. Si necesitas otra, cambiala desde el selector global del layout.'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border-2 border-primary-500/20 bg-white p-6 shadow-md">
        {(settingsMeta.user_persisted === false || settingsMeta.company_persisted === false) && (
          <div className="mb-6 rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-sm text-yellow-800">
            {isEnglish
              ? 'Some preferences are being kept only on this device for now. Full shared sync still needs one technical setup step.'
              : 'Algunas preferencias se estan guardando solo en este dispositivo por ahora. La sincronizacion completa aun necesita un ajuste tecnico final.'}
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
                <select value={normalizeItbisRate(companySettings.tax_rate)} onChange={(event) => updateCompanySettingField('tax_rate', Number(event.target.value))} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  {ITBIS_RATE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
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
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Online payments with Stripe' : 'Cobros online con Stripe'}</p>
                  <p className="mt-2 text-sm leading-6 text-dark-light">
                    {isEnglish
                      ? 'Stripe works in Billify as a secure payment portal for unpaid invoices. Customers open the public link or QR, confirm the invoice, and pay in a hosted checkout.'
                      : 'Stripe encaja en Billify como portal de cobro de facturas pendientes: el cliente abre el enlace publico o el QR, ve la factura validada y paga en un checkout seguro.'}
                  </p>
                  <p className="mt-2 text-sm leading-6 text-dark-light">
                    {isEnglish
                      ? 'The secure Stripe connection is prepared only once by the technical team. Here you just decide if this company can use it and whether online collections are enabled.'
                      : 'La conexion segura de Stripe se prepara una sola vez con apoyo tecnico. Aqui solo decides si esta empresa la puede usar y si el cobro online queda habilitado.'}
                  </p>

                  <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <label className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                      <span className="font-semibold text-dark-DEFAULT">{isEnglish ? 'Enable Stripe for this company' : 'Activar Stripe para esta empresa'}</span>
                      <input type="checkbox" checked={Boolean(companySettings.stripe_enabled)} onChange={(event) => updateCompanySettingField('stripe_enabled', event.target.checked)} className="h-5 w-5 accent-primary-500" />
                    </label>
                    <label className={`${checkboxCardClass} flex cursor-pointer items-center justify-between gap-4`}>
                      <span className="font-semibold text-dark-DEFAULT">{isEnglish ? 'Allow online invoice payments' : 'Permitir cobro online de facturas'}</span>
                      <input type="checkbox" checked={Boolean(companySettings.stripe_collect_invoice_payments)} onChange={(event) => updateCompanySettingField('stripe_collect_invoice_payments', event.target.checked)} className="h-5 w-5 accent-primary-500" />
                    </label>
                  </div>

                  <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Bank statement label' : 'Nombre que vera el cliente en su estado de cuenta'}</label>
                      <input type="text" maxLength={22} value={companySettings.stripe_statement_descriptor || ''} onChange={(event) => updateCompanySettingField('stripe_statement_descriptor', event.target.value)} placeholder="BILLIFY STORE" className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                      <p className="mt-2 text-xs text-dark-light">{isEnglish ? 'Optional. This is what the customer may see on the card statement if it meets Stripe rules.' : 'Opcional. Este nombre puede aparecer en el cargo de la tarjeta si cumple las reglas de Stripe.'}</p>
                    </div>
                    <div className="rounded-xl border border-secondary-300 bg-white px-4 py-3 text-sm">
                      <p className="font-bold text-dark-DEFAULT">{isEnglish ? 'Main connection' : 'Conexion principal'}</p>
                      <p className={settingsMeta.stripe_secret_configured ? 'mt-1 text-emerald-700' : 'mt-1 text-amber-700'}>
                        {settingsMeta.stripe_secret_configured
                          ? (isEnglish ? 'Ready' : 'Lista')
                          : (isEnglish ? 'Pending' : 'Pendiente')}
                      </p>
                    </div>
                    <div className="rounded-xl border border-secondary-300 bg-white px-4 py-3 text-sm">
                      <p className="font-bold text-dark-DEFAULT">{isEnglish ? 'Automatic confirmation' : 'Confirmacion automatica'}</p>
                      <p className={settingsMeta.stripe_webhook_configured ? 'mt-1 text-emerald-700' : 'mt-1 text-amber-700'}>
                        {settingsMeta.stripe_webhook_configured
                          ? (isEnglish ? 'Ready' : 'Lista')
                          : (isEnglish ? 'Recommended' : 'Recomendada')}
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
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Company access map' : 'Mapa de acceso por empresa'}</p>
              <p className="mt-2 text-sm leading-6 text-dark-light">
                {isEnglish
                  ? 'Choose one role at a time so access is easier to understand. You can decide which areas each role can open and which sensitive actions it can perform.'
                  : 'Elige un rol a la vez para que la gestion sea mas clara. Puedes decidir que areas puede abrir cada rol y que acciones sensibles puede ejecutar.'}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {permissionRoleSummaries.map((role) => (
                <button
                  key={role.value}
                  type="button"
                  onClick={() => setSelectedPermissionRole(role.value)}
                  className={`rounded-2xl border p-5 text-left transition ${
                    selectedPermissionRole === role.value
                      ? 'border-primary-500 bg-primary-50 shadow-[0_18px_34px_-22px_rgba(255,209,0,0.65)]'
                      : 'border-secondary-300 bg-white hover:border-primary-500/35 hover:bg-primary-50/60'
                  }`}
                >
                  <p className="text-xs font-black uppercase tracking-[0.18em] text-primary-700">{role.label}</p>
                  <p className="mt-3 text-2xl font-bold text-dark-DEFAULT">{role.enabledModules}</p>
                  <p className="mt-1 text-sm text-dark-light">
                    {isEnglish ? 'enabled sections' : 'modulos habilitados'}
                  </p>
                  <p className="mt-3 text-sm font-semibold text-dark-DEFAULT">
                    {role.enabledPermissions} {isEnglish ? 'sensitive actions available' : 'acciones sensibles disponibles'}
                  </p>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-secondary-300 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-dark-DEFAULT">
                    {isEnglish ? `Editing access for ${selectedRoleLabel}` : `Editando acceso para ${selectedRoleLabel}`}
                  </h3>
                  <p className="mt-1 text-sm text-dark-light">
                    {isEnglish
                      ? 'Turn on the sections this role can open in the active company.'
                      : 'Activa las secciones que este rol puede abrir dentro de la empresa activa.'}
                  </p>
                </div>
                <span className="inline-flex rounded-full border border-primary-500/25 bg-primary-50 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-primary-700">
                  {isEnglish ? 'Module access' : 'Acceso por modulo'}
                </span>
              </div>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {Object.keys(DEFAULT_MODULE_RULES).map((moduleKey) => {
                  const checked = companySettings.permission_overrides?.modules?.[moduleKey]?.includes(selectedPermissionRole)
                  return (
                    <label key={moduleKey} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-secondary-300 bg-secondary-50 px-4 py-4">
                      <div>
                        <p className="font-semibold text-dark-DEFAULT">{MODULE_LABELS[moduleKey] || moduleKey}</p>
                        <p className="mt-1 text-sm leading-6 text-dark-light">
                          {MODULE_DESCRIPTIONS[moduleKey]?.[isEnglish ? 'en' : 'es'] || ''}
                        </p>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(checked)}
                        onChange={() => togglePermissionRole('modules', moduleKey, selectedPermissionRole)}
                        className="mt-1 h-5 w-5 accent-primary-500"
                      />
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-secondary-300 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div>
                  <h3 className="text-lg font-bold text-dark-DEFAULT">{isEnglish ? 'Sensitive actions' : 'Acciones sensibles'}</h3>
                  <p className="mt-1 text-sm text-dark-light">
                    {isEnglish
                      ? 'These controls decide what the selected role is allowed to do after entering a section.'
                      : 'Estos controles definen que puede hacer el rol seleccionado despues de entrar a una seccion.'}
                  </p>
                </div>
                <span className="inline-flex rounded-full border border-primary-500/25 bg-primary-50 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-primary-700">
                  {selectedRoleLabel}
                </span>
              </div>
              <div className="mt-5 grid gap-4 xl:grid-cols-2">
                {PERMISSION_GROUPS.map(([labelEs, labelEn, permissionKeys]) => (
                  <div key={labelEs} className="rounded-xl border border-secondary-300 bg-secondary-50 p-4">
                    <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? labelEn : labelEs}</p>
                    <div className="mt-4 space-y-3">
                      {permissionKeys.map((permissionKey) => {
                        const checked = companySettings.permission_overrides?.permissions?.[permissionKey]?.includes(selectedPermissionRole)
                        return (
                          <label key={permissionKey} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-secondary-300 bg-white px-4 py-3">
                            <div>
                              <p className="font-semibold text-dark-DEFAULT">{PERMISSION_LABELS[permissionKey] || permissionKey}</p>
                              <p className="mt-1 text-sm leading-6 text-dark-light">
                                {PERMISSION_DESCRIPTIONS[permissionKey]?.[isEnglish ? 'en' : 'es'] || ''}
                              </p>
                            </div>
                            <input
                              type="checkbox"
                              checked={Boolean(checked)}
                              onChange={() => togglePermissionRole('permissions', permissionKey, selectedPermissionRole)}
                              className="mt-1 h-5 w-5 accent-primary-500"
                            />
                          </label>
                        )
                      })}
                    </div>
                  </div>
                ))}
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
            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Live preview settings' : 'Ajustes de vista inmediata'}</p>
              <p className="mt-2 text-sm leading-6 text-dark-light">
                {isEnglish
                  ? 'Theme and language apply immediately in the workspace. Save them to keep the same experience on your next visit.'
                  : 'El tema y el idioma se aplican de inmediato en el panel. Guardalos para mantener la misma experiencia en tu proxima visita.'}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Theme' : 'Tema'}</label>
                <select value={userPreferences.theme} onChange={(event) => updateUserPreferenceField('theme', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="light">{isEnglish ? 'Light' : 'Claro'}</option>
                  <option value="dark">{isEnglish ? 'Dark' : 'Oscuro'}</option>
                  <option value="system">{isEnglish ? 'Follow system' : 'Seguir sistema'}</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Density' : 'Densidad'}</label>
                <select value={userPreferences.density} onChange={(event) => updateUserPreferenceField('density', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="comfortable">{isEnglish ? 'Comfortable' : 'Comoda'}</option>
                  <option value="compact">{isEnglish ? 'Compact' : 'Compacta'}</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Date format' : 'Formato de fecha'}</label>
                <select value={userPreferences.date_format} onChange={(event) => updateUserPreferenceField('date_format', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="dd/mm/yyyy">DD/MM/YYYY</option>
                  <option value="mm/dd/yyyy">MM/DD/YYYY</option>
                  <option value="yyyy-mm-dd">YYYY-MM-DD</option>
                </select>
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Language' : 'Idioma'}</label>
                <select value={userPreferences.language} onChange={(event) => updateUserPreferenceField('language', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="es-DO">Espanol (DO)</option>
                  <option value="en-US">English (US)</option>
                </select>
              </div>
            </div>

            {[
              ['sidebar_collapsed', isEnglish ? 'Collapse sidebar by default' : 'Dejar el menu lateral plegado por defecto'],
              ['reduce_motion', isEnglish ? 'Reduce animations' : 'Reducir animaciones'],
              ['show_dashboard_totals', isEnglish ? 'Show totals on dashboard' : 'Mostrar totales en dashboard'],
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
              <span>{loadingKey === 'Apariencia actualizada' ? (isEnglish ? 'Applying...' : 'Aplicando...') : (isEnglish ? 'Save appearance' : 'Guardar apariencia')}</span>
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
              <p className="text-xs font-black uppercase tracking-[0.16em] text-amber-800">{isEnglish ? 'How sending works' : 'Como funciona el envio'}</p>
              <p className="mt-2 leading-6">
                {isEnglish
                  ? 'Invoices are sent to the email saved on the customer record. Reply email, copy recipients, and signature only personalize the message.'
                  : 'La factura se envia al correo guardado en la ficha del cliente. El correo para respuestas, la copia y la firma solo personalizan el mensaje.'}
              </p>
              <p className="mt-2 leading-6">
                {isEnglish
                  ? 'The sending mailbox is connected once by the technical team. Here your team only defines the tone, wording, and optional recipients.'
                  : 'La cuenta que realmente envia el correo la conecta el equipo tecnico una sola vez. Aqui tu equipo solo define el tono del mensaje y los destinatarios opcionales.'}
              </p>
              <p className="mt-2 leading-6">
                {isEnglish
                  ? 'If your business uses Gmail, the safest setup is two-step verification plus an app password managed by your administrator.'
                  : 'Si tu negocio usa Gmail, la configuracion mas segura es activar la verificacion en dos pasos y usar una contrasena de aplicacion gestionada por el administrador.'}
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Reply email' : 'Correo para respuestas'}</label>
                <input type="text" value={companySettings.email_reply_to} onChange={(event) => updateCompanySettingField('email_reply_to', event.target.value)} inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false} className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${companySettingErrors.email_reply_to ? 'border-red-500' : 'border-secondary-300'}`} />
                {companySettingErrors.email_reply_to ? <p className="mt-1 text-sm font-semibold text-red-600">{companySettingErrors.email_reply_to}</p> : null}
              </div>
              <div>
                <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Copy recipient' : 'Enviar copia a'}</label>
                <input type="text" value={companySettings.email_cc} onChange={(event) => updateCompanySettingField('email_cc', event.target.value)} inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="email" spellCheck={false} className={`w-full rounded-xl border-2 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500 ${companySettingErrors.email_cc ? 'border-red-500' : 'border-secondary-300'}`} />
                {companySettingErrors.email_cc ? <p className="mt-1 text-sm font-semibold text-red-600">{companySettingErrors.email_cc}</p> : null}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Email signature' : 'Firma del correo'}</label>
              <textarea value={companySettings.email_signature} onChange={(event) => updateCompanySettingField('email_signature', event.target.value)} rows={4} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Invoice email template' : 'Plantilla de factura'}</p>
              <div className="mt-4 grid gap-4">
                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label className="block text-sm font-semibold text-dark-light">{isEnglish ? 'Subject' : 'Asunto'}</label>
                    <span className="text-xs text-dark-light">{isEnglish ? 'You can insert customer and invoice data below.' : 'Puedes insertar datos del cliente y de la factura abajo.'}</span>
                  </div>
                  <input ref={invoiceSubjectRef} value={companySettings.invoice_email_subject_template} onChange={(event) => updateCompanySettingField('invoice_email_subject_template', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Message body' : 'Mensaje inicial'}</label>
                  <textarea ref={invoiceMessageRef} value={companySettings.invoice_email_message_template} onChange={(event) => updateCompanySettingField('invoice_email_message_template', event.target.value)} rows={6} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div className="rounded-xl border border-secondary-300 bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Insert customer data' : 'Insertar datos del cliente'}</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {EMAIL_TEMPLATE_TOKENS.map((item) => (
                      <button
                        key={`invoice-${item.token}`}
                        type="button"
                        onClick={() => insertTokenInTemplateField('invoice_email_message_template', item.token, invoiceMessageRef)}
                        className="rounded-xl border border-secondary-300 bg-secondary-50 px-4 py-3 text-left transition hover:border-primary-500 hover:bg-primary-50"
                      >
                        <p className="font-semibold text-dark-DEFAULT">{item[isEnglish ? 'en' : 'es']}</p>
                        <p className="mt-1 text-xs text-dark-light">{item.token}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-secondary-300 bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Preview' : 'Vista previa'}</p>
                  <p className="mt-4 text-sm font-semibold text-dark-DEFAULT">{renderTemplatePreview(companySettings.invoice_email_subject_template, emailPreviewTokens)}</p>
                  <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary-50 p-4 text-sm leading-6 text-dark-light">{renderTemplatePreview(companySettings.invoice_email_message_template, emailPreviewTokens)}</pre>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-primary-500/20 bg-primary-50/70 p-5">
              <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Payment receipt template' : 'Plantilla de recibo de pago'}</p>
              <div className="mt-4 grid gap-4">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Subject' : 'Asunto'}</label>
                  <input ref={paymentSubjectRef} value={companySettings.payment_receipt_subject_template} onChange={(event) => updateCompanySettingField('payment_receipt_subject_template', event.target.value)} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="mb-2 block text-sm font-semibold text-dark-light">{isEnglish ? 'Message body' : 'Mensaje inicial'}</label>
                  <textarea ref={paymentMessageRef} value={companySettings.payment_receipt_message_template} onChange={(event) => updateCompanySettingField('payment_receipt_message_template', event.target.value)} rows={6} className="w-full rounded-xl border-2 border-secondary-300 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div className="rounded-xl border border-secondary-300 bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Insert payment data' : 'Insertar datos del pago'}</p>
                  <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {EMAIL_TEMPLATE_TOKENS.map((item) => (
                      <button
                        key={`receipt-${item.token}`}
                        type="button"
                        onClick={() => insertTokenInTemplateField('payment_receipt_message_template', item.token, paymentMessageRef)}
                        className="rounded-xl border border-secondary-300 bg-secondary-50 px-4 py-3 text-left transition hover:border-primary-500 hover:bg-primary-50"
                      >
                        <p className="font-semibold text-dark-DEFAULT">{item[isEnglish ? 'en' : 'es']}</p>
                        <p className="mt-1 text-xs text-dark-light">{item.token}</p>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-secondary-300 bg-white p-4">
                  <p className="text-xs font-black uppercase tracking-[0.16em] text-primary-700">{isEnglish ? 'Preview' : 'Vista previa'}</p>
                  <p className="mt-4 text-sm font-semibold text-dark-DEFAULT">{renderTemplatePreview(companySettings.payment_receipt_subject_template, emailPreviewTokens)}</p>
                  <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-secondary-50 p-4 text-sm leading-6 text-dark-light">{renderTemplatePreview(companySettings.payment_receipt_message_template, emailPreviewTokens)}</pre>
                </div>
              </div>
            </div>
            {[
              ['auto_send_invoice', isEnglish ? 'Send invoice automatically' : 'Enviar factura automaticamente'],
              ['attach_pdf_to_email', isEnglish ? 'Attach PDF to the email' : 'Adjuntar PDF al correo'],
              ['send_payment_receipt', isEnglish ? 'Send receipt after recording payment' : 'Enviar recibo al registrar pago'],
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
              <span>{loadingKey === 'Ajustes de email actualizados' ? (isEnglish ? 'Saving...' : 'Guardando...') : (isEnglish ? 'Save email settings' : 'Guardar email')}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
