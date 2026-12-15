import { createClient } from '@supabase/supabase-js'
import { validateBackendConfig } from './backend-config.js'
import { recoveryCallback } from './recovery.js'

const config = validateBackendConfig(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)

function consumeCallback() {
  const callback = recoveryCallback(window.location.href)
  if (!callback) return null
  // Clear tokens before creating any SDK client. Keep this tab out of the
  // workspace even if a different user already has a persistent session.
  window.history.replaceState(null, '', '/?reset=1')
  if (!config || !callback.credentials) return Promise.resolve(null)
  const { auth } = createClient(config.url, config.key, { auth: {
    persistSession: false, autoRefreshToken: false, detectSessionInUrl: false,
    storageKey: 'eclean-password-recovery'
  } })
  return auth.setSession(callback.credentials).then(({ data, error }) =>
    error || !data.user?.email ? null : { auth, email: data.user.email }
  ).catch(() => null)
}

export const recovery = consumeCallback()
export const supabase = config && !recovery ? createClient(config.url, config.key) : null
