import { create } from 'zustand'
import { API_URL } from '../config/api'
import { isSupabaseConfigured, supabase } from '../config/supabase'
import { buildProfileFromAuthUser } from '../utils/authProfile'
import { parseApiResponse } from '../utils/apiResponse'

const isAbortError = (error) => error?.name === 'AbortError'
let authStateSubscription = null
let initializePromise = null

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const isNetworkFetchError = (error) => {
  const message = String(error?.message || '').toLowerCase()
  const name = String(error?.name || '').toLowerCase()

  return (
    message.includes('failed to fetch') ||
    message.includes('fetch failed') ||
    message.includes('network') ||
    message.includes('load failed') ||
    name.includes('fetch')
  )
}

const normalizeAuthError = (error) => {
  if (isAbortError(error)) {
    return new Error('La solicitud fue cancelada antes de completarse.')
  }

  if (!isSupabaseConfigured) {
    return new Error(
      'Supabase no está configurado. Revisa las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
    )
  }

  if (isNetworkFetchError(error)) {
    return new Error(
      'No se pudo conectar con el servicio de autenticación. Verifica tu internet o la configuración de Supabase e inténtalo de nuevo.'
    )
  }

  if (error?.message?.includes('Database error saving new user')) {
    return new Error(
      'Supabase no pudo guardar el nuevo usuario. Ejecuta el SQL fix_auth_signup_trigger.sql y vuelve a intentar.'
    )
  }

  if (error?.message?.includes('Error sending confirmation email')) {
    return new Error(
      'Supabase no pudo enviar el correo de confirmacion. Revisa en Supabase Authentication > URL Configuration que el Site URL y los Redirect URLs incluyan este dominio, y en Authentication > Email que el proveedor SMTP este funcionando.'
    )
  }

  return error
}

const signInWithRetry = async (email, password, attempts = 2) => {
  let lastError = null

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const result = await supabase.auth.signInWithPassword({ email, password })
      if (!result?.error) {
        return result
      }

      lastError = result.error
      if (!isNetworkFetchError(result.error) || attempt === attempts) {
        throw result.error
      }
    } catch (error) {
      lastError = error
      if (!isNetworkFetchError(error) || attempt === attempts) {
        throw error
      }
    }

    await wait(350 * attempt)
  }

  throw lastError || new Error('No se pudo iniciar sesión')
}

const fetchCurrentUserProfile = async (token) => {
  if (!token) return null

  try {
    const response = await fetch(`${API_URL}/auth/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })

    const result = await parseApiResponse(response).catch(() => null)
    if (!response.ok || !result?.success) return null

    return result.data || null
  } catch (error) {
    if (!isAbortError(error)) {
      console.error('Error obteniendo perfil desde backend:', error)
    }
    return null
  }
}

const markLastLogin = async (userId) => {
  if (!userId) return

  try {
    const { error } = await supabase
      .from('users')
      .update({ last_login: new Date().toISOString() })
      .eq('id', userId)

    if (error && !isAbortError(error)) {
      console.error('Error actualizando last_login:', error)
    }
  } catch (error) {
    if (!isAbortError(error)) {
      console.error('Error actualizando last_login:', error)
    }
  }
}

const resolveUserProfile = async (authUser, session) => {
  if (!authUser) return null

  const token = session?.access_token || localStorage.getItem('token')
  const authProfile = buildProfileFromAuthUser(authUser)
  const [databaseProfileResult, backendProfileResult] = await Promise.allSettled([
    supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single(),
    fetchCurrentUserProfile(token),
  ])

  let mergedProfile = { ...authUser, ...authProfile }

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

                  if (event === 'SIGNED_IN') {
                    void markLastLogin(nextSession.user?.id)
                  }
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
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await signInWithRetry(email, password)
      if (error) throw error
      if (!data?.session || !data?.user) {
        throw new Error('No se pudo establecer una sesión válida. Intenta nuevamente.')
      }

      localStorage.setItem('token', data.session.access_token)

      const fallbackUser = {
        ...data.user,
        ...buildProfileFromAuthUser(data.user),
        companies: data.user?.companies || [],
      }

      set({
        session: data.session,
        user: fallbackUser,
      })

      const [profileResult] = await Promise.allSettled([
        resolveUserProfile(data.user, data.session),
        markLastLogin(data.user.id),
      ])

      if (profileResult.status === 'fulfilled' && profileResult.value) {
        set({
          session: data.session,
          user: profileResult.value,
        })
      }

      return data
    } catch (error) {
      throw normalizeAuthError(error)
    }
  },

  signInWithGoogle: async ({ redirectTo } = {}) => {
    try {
      if (!isSupabaseConfigured) {
        throw new Error('Supabase no está configurado')
      }

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectTo || `${window.location.origin}/login`,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      })

      if (error) throw error
      return data
    } catch (error) {
      throw normalizeAuthError(error)
    }
  },

  // Registro con Supabase Auth
  signUp: async (email, password, metadata = {}) => {
    try {
      const emailRedirectTo = `${window.location.origin}/login`
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: metadata,
          emailRedirectTo,
        },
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

      const response = await fetch(`${API_URL}/auth/avatar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      })

      const result = await parseApiResponse(response)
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
