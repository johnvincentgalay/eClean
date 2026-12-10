import { createClient } from '@supabase/supabase-js'
import { validateBackendConfig } from './backend-config.js'

const config = validateBackendConfig(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
export const supabase = config ? createClient(config.url, config.key) : null
