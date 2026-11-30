import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js'

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim()

/**
 * Si no hay variables de entorno, la app funciona como siempre: datos locales en
 * IndexedDB. Con Supabase configurado pasa a exigir login y a guardar en la nube.
 */
export const isRemote = Boolean(url && key)

export const supabase: SupabaseClient | null = isRemote
  ? createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null

export function requireClient(): SupabaseClient {
  if (!supabase) throw new Error('Supabase no está configurado')
  return supabase
}

export async function getSession(): Promise<Session | null> {
  if (!supabase) return null
  const { data, error } = await supabase.auth.getSession()
  if (error) throw new Error(error.message)
  return data.session
}

export function onAuthChange(callback: (session: Session | null) => void): () => void {
  if (!supabase) return () => {}
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}

function authErrorMessage(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('invalid login credentials')) return 'Email o contraseña incorrectos.'
  if (normalized.includes('email not confirmed')) return 'Falta confirmar el email de la cuenta.'
  if (normalized.includes('too many requests')) return 'Demasiados intentos. Esperá un minuto y probá de nuevo.'
  return message
}

export async function signIn(email: string, password: string): Promise<void> {
  const client = requireClient()
  try {
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) throw new Error(authErrorMessage(error.message))
  } catch (error) {
    if (error instanceof Error && /fetch|network/i.test(error.message)) {
      throw new Error('No se pudo conectar con el servidor. Revisá la conexión e intentá de nuevo.')
    }
    throw error
  }
}

export async function signOut(): Promise<void> {
  if (!supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw new Error(error.message)
}
