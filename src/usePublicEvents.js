import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { collectRows } from './queries.js'
import { events } from './events.js'

// Stay compatible with deployments through migration 09. Remaining places are
// an optional public aggregate, never a count of RLS-filtered participant rows.
const countsEnabled = import.meta.env.VITE_ENABLE_EVENT_AVAILABILITY === 'true'
const columns = 'id,title,category,location,description,starts_at,ends_at,capacity,lifecycle_status,supplies,participant_instructions,safety_plan,waste_handover_plan,organizations(name)'

async function loadDirectory(signal) {
  const rows = await collectRows(() => supabase.from('events').select(columns, { count:'exact' })
    .eq('review_status', 'approved').order('starts_at').order('id'), signal)
  const places = new Map()
  for (let i = 0; countsEnabled && i < rows.length; i += 500) {
    const ids = rows.slice(i, i + 500).map(e => e.id)
    const { data } = await supabase.rpc('event_availability', { p_events: ids }).abortSignal(signal)
    data?.forEach(row => places.set(row.event_id, row.spots_left))
  }
  return rows.map(row => ({
    ...row, organizer: row.organizations?.name || 'Individual organizer', remaining: places.get(row.id)
  }))
}

export function usePublicEvents() {
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState({ items: supabase ? [] : events, loading: !!supabase, error: '' })
  const refresh = () => setRevision(n => n + 1)
  useEffect(() => {
    if (!supabase) return
    // Other tabs and other reviewers cannot dispatch events into this window.
    const refreshVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    const timer = window.setInterval(refreshVisible, 60000)
    document.addEventListener('visibilitychange', refreshVisible)
    window.addEventListener('online', refreshVisible)
    window.addEventListener('eclean-events-changed', refresh)
    window.addEventListener('eclean-participation-changed', refresh)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshVisible)
      window.removeEventListener('online', refreshVisible)
      window.removeEventListener('eclean-events-changed', refresh)
      window.removeEventListener('eclean-participation-changed', refresh)
    }
  }, [])
  useEffect(() => {
    if (!supabase) return
    const controller = new AbortController()
    const { signal } = controller
    setState(previous => ({ ...previous, loading: true, error: '' }))
    loadDirectory(signal).then(items => {
      if (!signal.aborted) setState({ items, loading: false, error: '' })
    }).catch(() => {
      if (!signal.aborted) setState({ items: [], loading: false, error: 'We could not load published activities. Check your connection and try again.' })
    })
    return () => controller.abort()
  }, [revision])
  return { ...state, readOnly: !supabase, refresh }
}
