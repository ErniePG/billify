import { create } from 'zustand'
import { supabase } from '../config/supabase'

const isAbortError = (error) => error?.name === 'AbortError'
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
let authStateSubscription = null
let initializePromise = null

const normalizeAuthError = (error) => {
  if (isAbortError(error)) {
    return new Error('La solicitud fue cancelada antes de completarse.')
  }

  if (error?.message?.includes('Database error saving new user')) {
    return new Error(
      'Supabase no pudo guardar el nuevo usuario. Ejecuta el SQL fix_auth_signup_trigger.sql y vuelve a intentar.'
    )
  }

  return error
}

const fetchCurrentUserProfile = async (token) => {
  if (!token) return null

  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    const result = await response.json().catch(() => null)
    if (!response.ok || !result?.success) return null

    return result.data || null
  } catch (error) {
    if (!isAbortError(error)) {
      console.error('Error obteniendo perfil desde backend:', error)
    }
    return null
  }
}

const resolveUserProfile = async (authUser, session) => {
  if (!authUser) return null

  const token = session?.access_token || localStorage.getItem('token')
  const [databaseProfileResult, backendProfileResult] = await Promise.allSettled([
    supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single(),
    fetchCurrentUserProfile(token),
  ])

  let mergedProfile = { ...authUser }

  if (databaseProfileResult.status === 'fulfilled') {
    const { data: userData, error: userError } = databaseProfileResult.value
    if (!userError && userData) {
      mergedProfile = { ...mergedProfile, ...userData }
    }
  } else if (!isAbortError(databaseProfileResult.reason)) {
    console.error('Error obteniendo perfil local:', databaseProfileResult.reason)
  }

  const backendProfile =
    backendProfileResult.status === 'fulfilled' ? backendProfileResult.value : null

  if (backendProfileResult.status === 'rejected' && !isAbortError(backendProfileResult.reason)) {
    console.error('Error obteniendo perfil desde backend:', backendProfileResult.reason)
  }

  if (backendProfile) {
    return { ...mergedProfile, ...backendProfile }
  }

  return mergedProfile
}

export const useAuthStore = create((set, get) => ({
  user: null,
  session: null,
  loading: true,

  // Inicializar sesion al cargar la app
  initialize: async () => {
    if (initializePromise) {
      return initializePromise
    }

    initializePromise = (async () => {
      try {
        if (!authStateSubscription) {
          const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
            void (async () => {
              try {
                if (event === 'PASSWORD_RECOVERY') {
                  console.log('PASSWORD_RECOVERY detectado')
                }

                if (nextSession) {
                  localStorage.setItem('token', nextSession.access_token)
                  const user = await resolveUserProfile(nextSession.user, nextSession)

                  set({
                    session: nextSession,
                    user,
                    loading: false,
                  })
                } else {
                  set({ session: null, user: null, loading: false })
                  localStorage.removeItem('token')
                }
              } catch (error) {
                if (!isAbortError(error)) {
                  console.error('Error en cambio de autenticacion:', error)
                }
              }
            })()
          })

          authStateSubscription = data?.subscription || null
        }

        const { data: { session }, error: sessionError } = await supabase.auth.getSession()

        if (sessionError && !isAbortError(sessionError)) {
          console.error('Error obteniendo sesion:', sessionError)
        }

        if (session) {
          localStorage.setItem('token', session.access_token)
          const user = await resolveUserProfile(session.user, session)
          set({ session, user, loading: false })
        } else {
          set({ session: null, user: null, loading: false })
          localStorage.removeItem('token')
        }
      } catch (error) {
        if (!isAbortError(error)) {
          console.error('Error initializing auth:', error)
        }
        set({ loading: false })
      } finally {
        initializePromise = null
      }
    })()

    return initializePromise
  },

  // Login con Supabase Auth
  signIn: async (email, password) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error

      if (data.session) localStorage.setItem('token', data.session.access_token)

      if (data.user) {
        const user = await resolveUserProfile(data.user, data.session)

        // Actualizar last_login sin bloquear el acceso si falla
        const { error: lastLoginError } = await supabase
          .from('users')
          .update({ last_login: new Date().toISOString() })
          .eq('id', data.user.id)

        if (lastLoginError && !isAbortError(lastLoginError)) {
          console.error('Error actualizando last_login:', lastLoginError)
        }

        set({
          session: data.session,
          user,
        })
      }

      return data
    } catch (error) {
      throw normalizeAuthError(error)
    }
  },

  // Registro con Supabase Auth
  signUp: async (email, password, metadata = {}) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: metadata },
      })
      if (error) throw error

      if (data.session) {
        localStorage.setItem('token', data.session.access_token)

        if (data.user) {
          const user = await resolveUserProfile(data.user, data.session)
          set({ session: data.session, user })
        }
      }

      return data
    } catch (error) {
      throw normalizeAuthError(error)
    }
  },

  // Cerrar sesion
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
          updated_at: new Date().toISOString(),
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

  // Cambiar contrasena desde reset link
  updatePassword: async (newPassword) => {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('No hay sesion activa. El link puede haber expirado.')

      const { data, error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error

      return data
    } catch (error) {
      console.error('Error al actualizar contrasena:', error)
      throw error
    }
  },

  // Subir avatar del usuario
  updateAvatar: async (file) => {
    try {
      const currentUser = get().user
      if (!currentUser) throw new Error('No hay usuario autenticado')

      const token = localStorage.getItem('token')
      if (!token) throw new Error('No hay sesion activa')

      const formData = new FormData()
      formData.append('file', file)

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
      const response = await fetch(`${apiUrl}/auth/avatar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      const result = await response.json()
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Error al subir avatar')
      }

      const avatarUrl = result.data?.avatar_url || result.data?.url
      const updatedUser = { ...currentUser, avatar_url: avatarUrl }
      set({ user: updatedUser })
      return updatedUser
    } catch (error) {
      console.error('Error updating avatar:', error)
      throw error
    }
  },

  // Enviar email de recuperacion de contrasena
  resetPassword: async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) throw error
  },

  // Obtener token JWT actual
  getToken: () => localStorage.getItem('token'),

  // Helper: obtener company_id del usuario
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
