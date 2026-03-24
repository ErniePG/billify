import { useState, useEffect } from 'react'
import {  
  Settings,  
  User,  
  Bell, 
  Shield, 
  Palette, 
  FileText, 
  Mail, 
  Save, 
  Upload, 
  Eye, 
  EyeOff, 
  Lock,
  Camera
} from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'

const profileSchema = z.object({
  first_name: z.string().min(2, 'Mínimo 2 caracteres'),
  last_name: z.string().min(2, 'Mínimo 2 caracteres'),
  phone: z.string().optional(),
})

const passwordSchema = z.object({
  newPassword: z.string().min(6, 'Mínimo 6 caracteres'),
  confirmPassword: z.string().min(6, 'Mínimo 6 caracteres'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Las contraseñas no coinciden",
  path: ["confirmPassword"],
})

export default function ConfiguracionPage() {
  const [activeTab, setActiveTab] = useState('perfil')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [avatarPreview, setAvatarPreview] = useState(null)
  const { user, updateProfile, updatePassword, updateAvatar } = useAuthStore()

  const {
    register: registerProfile,
    handleSubmit: handleSubmitProfile,
    formState: { errors: errorsProfile },
    reset: resetProfile,
  } = useForm({
    resolver: zodResolver(profileSchema),
  })

  const {
    register: registerPassword,
    handleSubmit: handleSubmitPassword,
    formState: { errors: errorsPassword },
    reset: resetPassword,
  } = useForm({
    resolver: zodResolver(passwordSchema),
  })

  useEffect(() => {
    if (user) {
      resetProfile({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone: user.phone || '',
      })
    }
  }, [user, resetProfile])

  const onSubmitProfile = async (data) => {
    setIsLoading(true)
    try {
      await updateProfile(data)
      toast.success('✅ Perfil actualizado exitosamente')
    } catch (error) {
      console.error('Error updating profile:', error)
      toast.error(error.message || 'Error al actualizar perfil')
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmitPassword = async (data) => {
    setIsLoading(true)
    try {
      await updatePassword(data.newPassword)
      toast.success('✅ Contraseña actualizada exitosamente')
      resetPassword()
    } catch (error) {
      console.error('Error updating password:', error)
      toast.error(error.message || 'Error al actualizar contraseña')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validar tamaño (máximo 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast.error('La imagen no puede superar 2MB')
      return
    }

    // Validar tipo
    if (!file.type.startsWith('image/')) {
      toast.error('Solo se permiten imágenes')
      return
    }

    // Preview
    const reader = new FileReader()
    reader.onloadend = () => {
      setAvatarPreview(reader.result)
    }
    reader.readAsDataURL(file)

    // Subir
    setIsLoading(true)
    try {
      await updateAvatar(file)
      toast.success('✅ Foto actualizada exitosamente')
    } catch (error) {
      console.error('Error uploading avatar:', error)
      toast.error(error.message || 'Error al subir la foto')
      setAvatarPreview(null)
    } finally {
      setIsLoading(false)
    }
  }

  const tabs = [
    { id: 'perfil', nombre: 'Perfil', icono: User },
    { id: 'seguridad', nombre: 'Seguridad', icono: Shield },
    { id: 'notificaciones', nombre: 'Notificaciones', icono: Bell },
    { id: 'facturacion', nombre: 'Facturación', icono: FileText },
    { id: 'apariencia', nombre: 'Apariencia', icono: Palette },
    { id: 'email', nombre: 'Email', icono: Mail },
  ]

  const roleNames = {
    admin: 'Administrador',
    contador: 'Contador',
    cajero: 'Cajero',
    user: 'Usuario'
  }

  const roleDescriptions = {
    admin: 'Acceso total al sistema',
    contador: 'Acceso a reportes y facturación',
    cajero: 'Acceso a facturación y pagos',
    user: 'Acceso básico'
  }

  const getAvatarUrl = () => {
    if (avatarPreview) return avatarPreview
    if (user?.avatar_url) return user.avatar_url
    return null
  }

  const getInitials = () => {
    if (user?.first_name && user?.last_name) {
      return `${user.first_name.charAt(0)}${user.last_name.charAt(0)}`.toUpperCase()
    }
    if (user?.email) {
      return user.email.charAt(0).toUpperCase()
    }
    return 'U'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary-500 via-accent-light to-primary-500"></div>
        <div className="pt-4">
          <h1 className="text-3xl font-bold text-dark-DEFAULT">Configuración</h1>
          <p className="text-dark-light mt-2">Administra las preferencias del sistema</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-2 overflow-x-auto">
        <div className="flex gap-2 min-w-max">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center space-x-2 px-4 py-3 rounded-lg font-semibold transition whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-primary-500 text-dark-DEFAULT'
                  : 'text-dark-light hover:bg-primary-50'
              }`}
            >
              <tab.icono className="h-5 w-5 flex-shrink-0" />
              <span>{tab.nombre}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="bg-white rounded-xl shadow-md border-2 border-primary-500/20 p-6">
        {activeTab === 'perfil' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-dark-DEFAULT flex items-center">
              <User className="h-6 w-6 mr-2 text-primary-500" />
              Información del Perfil
            </h2>

            {/* Avatar */}
            <div className="flex items-center space-x-4">
              <div className="relative">
                {getAvatarUrl() ? (
                  <img 
                    src={getAvatarUrl()} 
                    alt="Avatar" 
                    className="w-24 h-24 rounded-full object-cover border-4 border-primary-500"
                  />
                ) : (
                  <div className="w-24 h-24 bg-primary-500 rounded-full flex items-center justify-center border-4 border-primary-500">
                    <span className="text-dark-DEFAULT font-bold text-4xl">
                      {getInitials()}
                    </span>
                  </div>
                )}
                <label 
                  htmlFor="avatar-upload" 
                  className="absolute bottom-0 right-0 bg-dark-DEFAULT hover:bg-dark-light text-primary-500 p-2 rounded-full cursor-pointer transition shadow-lg"
                >
                  <Camera className="h-4 w-4" />
                  <input 
                    id="avatar-upload"
                    type="file" 
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                </label>
              </div>
              <div>
                <label htmlFor="avatar-upload" className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-2 px-4 rounded-lg flex items-center space-x-2 transition mb-2 cursor-pointer inline-flex">
                  <Upload className="h-4 w-4" />
                  <span>Subir Foto</span>
                </label>
                <p className="text-sm text-dark-light">JPG o PNG. Máximo 2MB.</p>
              </div>
            </div>

            {/* Role Badge */}
            <div className="bg-gradient-to-r from-primary-50 to-white rounded-xl p-4 border-2 border-primary-200">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-dark-light">Tu Rol</p>
                  <p className="text-2xl font-bold text-dark-DEFAULT">{roleNames[user?.role] || 'Usuario'}</p>
                  <p className="text-sm text-dark-light mt-1">{roleDescriptions[user?.role] || 'Acceso básico'}</p>
                </div>
                <Shield className="h-12 w-12 text-primary-500" />
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmitProfile(onSubmitProfile)} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Nombre *</label>
                  <input 
                    type="text" 
                    {...registerProfile('first_name')}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                      errorsProfile.first_name ? 'border-red-500' : 'border-secondary-300'
                    }`}
                    placeholder="Tu nombre"
                  />
                  {errorsProfile.first_name && (
                    <p className="mt-1 text-sm text-red-600">{errorsProfile.first_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Apellido *</label>
                  <input 
                    type="text" 
                    {...registerProfile('last_name')}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                      errorsProfile.last_name ? 'border-red-500' : 'border-secondary-300'
                    }`}
                    placeholder="Tu apellido"
                  />
                  {errorsProfile.last_name && (
                    <p className="mt-1 text-sm text-red-600">{errorsProfile.last_name.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Email</label>
                  <input 
                    type="email" 
                    value={user?.email || ''}
                    disabled
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl bg-secondary-100 cursor-not-allowed"
                  />
                  <p className="mt-1 text-xs text-dark-light">El email no se puede cambiar</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Teléfono</label>
                  <input 
                    type="tel" 
                    {...registerProfile('phone')}
                    className="w-full px-4 py-3 border-2 border-secondary-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500"
                    placeholder="809-555-1234"
                  />
                </div>
              </div>

              <button 
                type="submit" 
                disabled={isLoading}
                className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition transform hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none shadow-lg"
              >
                {isLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-dark-DEFAULT"></div>
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-5 w-5" />
                    <span>Guardar Cambios</span>
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'seguridad' && (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-dark-DEFAULT flex items-center">
              <Shield className="h-6 w-6 mr-2 text-primary-500" />
              Seguridad
            </h2>

            {/* Cambiar contraseña */}
            <div className="bg-gradient-to-r from-primary-50 to-white rounded-xl p-6 border-2 border-primary-200">
              <h3 className="font-bold text-dark-DEFAULT mb-4">Cambiar Contraseña</h3>
              <form onSubmit={handleSubmitPassword(onSubmitPassword)} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Nueva Contraseña *</label>
                  <div className="relative">
                    <input 
                      type={showPassword ? 'text' : 'password'}
                      {...registerPassword('newPassword')}
                      className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                        errorsPassword.newPassword ? 'border-red-500' : 'border-secondary-300'
                      }`}
                      placeholder="Mínimo 6 caracteres"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-light hover:text-dark-DEFAULT"
                    >
                      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  {errorsPassword.newPassword && (
                    <p className="mt-1 text-sm text-red-600">{errorsPassword.newPassword.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-dark-light mb-2">Confirmar Nueva Contraseña *</label>
                  <input 
                    type="password"
                    {...registerPassword('confirmPassword')}
                    className={`w-full px-4 py-3 border-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary-500 ${
                      errorsPassword.confirmPassword ? 'border-red-500' : 'border-secondary-300'
                    }`}
                    placeholder="Confirma tu contraseña"
                  />
                  {errorsPassword.confirmPassword && (
                    <p className="mt-1 text-sm text-red-600">{errorsPassword.confirmPassword.message}</p>
                  )}
                </div>
                <button 
                  type="submit"
                  disabled={isLoading}
                  className="bg-primary-500 hover:bg-primary-600 text-dark-DEFAULT font-bold py-3 px-6 rounded-xl flex items-center space-x-2 transition shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isLoading ? (
                    <>
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-dark-DEFAULT"></div>
                      <span>Actualizando...</span>
                    </>
                  ) : (
                    <>
                      <Lock className="h-5 w-5" />
                      <span>Actualizar Contraseña</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* 2FA */}
            <div className="bg-gradient-to-r from-accent-light/20 to-white rounded-xl p-6 border-2 border-primary-200">
              <h3 className="font-bold text-dark-DEFAULT mb-2">Autenticación de Dos Factores (2FA)</h3>
              <p className="text-sm text-dark-light mb-4">Agrega una capa extra de seguridad a tu cuenta</p>
              <button className="bg-dark-light hover:bg-dark-DEFAULT text-white font-semibold py-2 px-4 rounded-lg transition">
                Próximamente
              </button>
            </div>
          </div>
        )}

        {/* Otros tabs próximamente */}
        {['notificaciones', 'facturacion', 'apariencia', 'email'].includes(activeTab) && (
          <div className="text-center py-12 text-dark-light">
            <Settings className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-semibold">Próximamente...</p>
            <p className="text-sm">Esta sección estará disponible pronto</p>
          </div>
        )}
      </div>
    </div>
  )
}
