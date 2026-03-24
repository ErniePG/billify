import { create } from 'zustand'
import { supabase } from '../config/supabase'

export const useAuthStore = create((set, get) => ({
  user: null,
  session: null,
  loading: true,

  // Inicializar sesión al cargar la app
  initialize: async () => {
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession()

      if (sessionError) console.error('Error obteniendo sesión:', sessionError)

      if (session) {
        localStorage.setItem('token', session.access_token)

        const { data: userData, error: userError } = await supabase
          .from('users')
          .select('*')
          .eq('id', session.user.id)
          .single()

        if (!userError && userData) {
          set({ session, user: { ...session.user, ...userData }, loading: false })
        } else {
          set({ session, user: session.user, loading: false })
        }
      } else {
        set({ loading: false })
        localStorage.removeItem('token')
      }

      // Escuchar cambios de autenticación
      supabase.auth.onAuthStateChange(async (event, session) => {
        if (event === 'PASSWORD_RECOVERY') {
          console.log('🔑 PASSWORD_RECOVERY detectado')
        }

        if (session) {
          localStorage.setItem('token', session.access_token)

          const { data: userData } = await supabase
            .from('users')
            .select('*')
            .eq('id', session.user.id)
            .single()

          set({ session, user: userData ? { ...session.user, ...userData } : session.user })
        } else {
          set({ session: null, user: null })
          localStorage.removeItem('token')
        }
      })
    } catch (error) {
      console.error('❌ Error initializing auth:', error)
      set({ loading: false })
    }
  },

  // Login con Supabase Auth
  signIn: async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error

    if (data.session) localStorage.setItem('token', data.session.access_token)

    if (data.user) {
      const { data: userData } = await supabase
        .from('users')
        .select('*')
        .eq('id', data.user.id)
        .single()

      // Actualizar last_login
      await supabase
        .from('users')
        .update({ last_login: new Date().toISOString() })
        .eq('id', data.user.id)

      set({
        session: data.session,
        user: userData ? { ...data.user, ...userData } : data.user
      })
    }

    return data
  },

  // Registro con Supabase Auth
  signUp: async (email, password, metadata = {}) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: metadata }
    })
    if (error) throw error

    if (data.session) localStorage.setItem('token', data.session.access_token)

    if (data.user && metadata) {
      await supabase
        .from('users')
        .update({
          first_name: metadata.first_name,
          last_name: metadata.last_name,
          phone: metadata.phone,
        })
        .eq('id', data.user.id)
    }

    return data
  },

  // Cerrar sesión
  signOut: async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    localStorage.removeItem('token')
    set({ session: null, user: null })
  },

  // Actualizar perfil del usuario
  updateProfile: async (updates) => {
    try {
      const currentUser = get().user
      if (!currentUser) throw new Error('No hay usuario autenticado')

      const { data: userData, error: userError } = await supabase
        .from('users')
        .update({
          first_name: updates.first_name,
          last_name: updates.last_name,
          phone: updates.phone,
          updated_at: new Date().toISOString()
        })
        .eq('id', currentUser.id)
        .select()
        .single()

      if (userError) throw userError

      set({ user: { ...currentUser, ...userData } })
      return userData
    } catch (error) {
      console.error('Error updating profile:', error)
      throw error
    }
  },

  // Cambiar contraseña (desde reset link)
  updatePassword: async (newPassword) => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('No hay sesión activa. El link puede haber expirado.')

      const { data, error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      return data
    } catch (error) {
      console.error('❌ Error al actualizar contraseña:', error)
      throw error
    }
  },

  // Subir avatar del usuario
  updateAvatar: async (file) => {
    try {
      const currentUser = get().user
      if (!currentUser) throw new Error('No hay usuario autenticado')

      const fileExt = file.name.split('.').pop()
      const fileName = `${Date.now()}.${fileExt}`
      const filePath = `${currentUser.id}/${fileName}`

      // Bucket: 'avatars' (no cambia)
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true })

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)

      const { data: userData, error: updateError } = await supabase
        .from('users')
        .update({ avatar_url: publicUrl })
        .eq('id', currentUser.id)
        .select()
        .single()

      if (updateError) throw updateError

      set({ user: { ...currentUser, ...userData } })
      return userData
    } catch (error) {
      console.error('Error updating avatar:', error)
      throw error
    }
  },

  // Enviar email de recuperación de contraseña
  resetPassword: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  },

  // Obtener token JWT actual
  getToken: () => localStorage.getItem('token'),

  // Helper: obtener company_id del usuario (nueva columna migrada)
  // Antes era user.empresa_id, ahora es user.company_id
  getCompanyId: () => {
    const user = get().user
    return user?.company_id || null
  },

  // Helper: verificar si es super admin
  isSuperAdmin: () => {
    const user = get().user
    return user?.is_super_admin === true
  },
}))