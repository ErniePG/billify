import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'https://dummy.supabase.co'
)

const notConfiguredAuthError = {
  message: 'Supabase no está configurado correctamente. Revisa VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.',
}

const mockClient = {
  auth: {
    getSession: async () => ({ data: { session: null }, error: null }),
    signInWithPassword: async () => ({
      data: { user: null, session: null },
      error: notConfiguredAuthError,
    }),
    signInWithOAuth: async () => ({
      data: { provider: 'google', url: null },
      error: notConfiguredAuthError,
    }),
    signUp: async () => ({
      data: { user: null, session: null },
      error: notConfiguredAuthError,
    }),
    signOut: async () => ({ error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    updateUser: async () => ({ data: null, error: notConfiguredAuthError }),
    resetPasswordForEmail: async () => ({ error: notConfiguredAuthError }),
  }
}

let supabase

if (!isSupabaseConfigured) {
  console.warn('Supabase no configurado. Usando solo backend Flask.')
  supabase = mockClient
} else {
  // Cliente real de Supabase
  supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
}

export { supabase }
