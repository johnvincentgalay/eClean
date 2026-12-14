import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { clearEventDraft } from './host-event.js'

// Share one subscription across the directory and the workspace. Keep tokens in the SDK.
export function useSession() {
  const [session, setSession] = useState({ user: null, ready: !supabase, expired: false })
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const requested = useRef(false)

  useEffect(() => {
    if (!supabase) return
    let previousId
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, next) => {
      const user = next?.user ?? null
      if (previousId && previousId !== user?.id) clearEventDraft(previousId)
      const expired = event === 'SIGNED_OUT' && !requested.current
      previousId = user?.id
      if (user) setSignOutError('')
      setSession({ user, ready: true, expired })
    })
    return () => subscription.unsubscribe()
  }, [])

  async function signOut() {
    if (requested.current || !session.user) return
    requested.current = true
    setSigningOut(true)
    setSignOutError('')
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) throw error
    } catch {
      setSignOutError('We could not confirm sign-out with the server. Check your connection and try again.')
    } finally {
      requested.current = false
      setSigningOut(false)
    }
  }
  return { ...session, signOut, signingOut, signOutError }
}
