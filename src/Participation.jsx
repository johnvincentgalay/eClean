import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'

// Only the open activity needs an individual registration check.
export function EventJoin({ event, user, ready, remember, status }) {
  const [state, setState] = useState('loading')
  const [retry, setRetry] = useState(0)
  const pending = useRef(false)
  useEffect(() => {
    if (!user) return
    const controller = new AbortController()
    const { signal } = controller
    setState('loading')
    Promise.all([
      supabase.from('event_registrations').select('status').eq('event_id', event.id).eq('user_id', user.id).abortSignal(signal).maybeSingle(),
      supabase.from('profiles').select('id').eq('id', user.id).abortSignal(signal).maybeSingle()
    ]).then(([registration, profile]) => {
      if (signal.aborted) return
      if (registration.error || profile.error) setState('unavailable')
      else if (registration.data?.status === 'registered') setState('registered')
      else setState(profile.data ? 'ready' : 'profile')
    }).catch(() => { if (!signal.aborted) setState('unavailable') })
    return () => controller.abort()
  }, [user?.id, event.id, retry])

  async function join() {
    if (pending.current) return
    pending.current = true
    setState('busy')
    try {
      const result = await supabase.rpc('set_event_registration', { p_event: event.id, p_join: true })
      if (result.error) throw result.error
      setState('confirmed')
      window.dispatchEvent(new Event('eclean-participation-changed'))
    } catch (error) {
      if (error.message === 'Event is full') setState('full')
      else if (error.message === 'Save your individual profile before registering') setState('profile')
      else if (/not open|Event unavailable/.test(error.message)) setState('closed')
      else setState('unavailable')
    } finally { pending.current = false }
  }

  if (status !== 'Upcoming') return <p className="notice">Registration closed</p>
  if (!ready || (user && state === 'loading')) return <p className="notice" role="status">Checking registration…</p>
  if (user && ['confirmed', 'registered'].includes(state)) return <div className="join-panel">
    <p className="work-message" role="status">{state === 'confirmed' ? 'Registration confirmed.' : 'You are registered.'}</p>
    <a className="secondary-btn" href="#participation">View my activities</a>
  </div>
  if (state === 'closed') return <p className="work-message" role="alert">Registration has closed. Check the latest schedule.</p>
  if (state === 'full' || event.remaining === 0) return <p className="notice" role="status">This activity is full.</p>
  if (!user) return <a className="primary-btn" href="#account" onClick={remember}>Sign in to register</a>
  if (state === 'profile') return <a className="primary-btn" href="#profile-workspace" onClick={remember}>Save a display name to register</a>
  if (state === 'unavailable') return <div className="join-panel">
    <p className="work-message" role="alert">We could not verify your registration. Check your connection and try again.</p>
    <button className="secondary-btn" onClick={() => setRetry(n => n + 1)}>Check registration</button>
  </div>
  return <button className="primary-btn" aria-busy={state === 'busy'} disabled={state === 'busy'} onClick={join}>
    {state === 'busy' ? 'Registering…' : 'Register for event'}
  </button>
}
