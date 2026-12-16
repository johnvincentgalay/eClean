import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { collectRows } from './queries.js'
import { recentUpdates } from './updates.js'

async function load(userId, signal) {
  const registrations = collectRows(() => supabase.from('event_registrations')
    .select('id,event_id,status,updated_at,events!event_registrations_event_id_fkey(title),attendance(recorded_at)', {count:'exact'})
    .eq('user_id', userId).order('id'), signal)
  const latest = query => query.order('created_at',{ascending:false}).order('id').limit(40).abortSignal(signal)
  const [mine, changes, announcements, organizations] = await Promise.all([
    registrations,
    latest(supabase.from('event_updates').select('id,event_id,update_type,created_at,events!event_updates_event_id_fkey(title)')),
    latest(supabase.from('announcements').select('id,event_id,created_at')),
    latest(supabase.from('organizations').select('id,name,review_status,created_at').eq('created_by',userId))
  ])
  if (changes.error || announcements.error || organizations.error) throw Error('Updates unavailable')
  return recentUpdates({ registrations:mine, changes:changes.data, announcements:announcements.data, organizations:organizations.data })
}

export default function Updates({ userId }) {
  const [items, setItems] = useState(null)
  const [revision, setRevision] = useState(0)
  const [failed, setFailed] = useState(false)
  // Store only opaque state keys in this tab. Never cache messages or titles.
  const key = 'eclean:read:' + userId
  const [seen, setSeen] = useState(() => {
    try { return new Set(JSON.parse(sessionStorage.getItem(key)) || []) } catch { return new Set() }
  })
  useEffect(() => {
    const controller = new AbortController()
    setItems(null)
    setFailed(false)
    load(userId, controller.signal).then(rows => {
      if (!controller.signal.aborted) setItems(rows)
    }).catch(() => { if (!controller.signal.aborted) setFailed(true) })
    return () => controller.abort()
  }, [userId, revision])
  function mark(ids) {
    const read = new Set([...seen, ...ids])
    setSeen(read)
    try { sessionStorage.setItem(key,JSON.stringify([...read].slice(-150))) } catch { /* In-memory fallback */ }
  }
  return <section aria-label="Recent updates" className="work-card updates">
    <div className="section-heading">
      <h3>Recent updates</h3>
      <button className="secondary-btn" onClick={() => setRevision(n => n+1)}>Refresh updates</button>
    </div>
    {failed ? <p role="alert">Updates unavailable. Refresh or open the relevant workspace.</p>
      : !items ? <p role="status">Loading updates…</p>
      : !items.length ? <p>No updates yet. Your registrations and review decisions will appear here.</p>
      : <>
        <p className="field-help">Open a workspace to see details. Read marks apply in this tab.</p>
        <ul>{items.map(item => <li key={item.id}>
          <a href={item.href} onClick={() => mark([item.id])}>
            <span>{item.title}</span>
            <strong>{!seen.has(item.id) && 'New · '}{item.label}</strong>
          </a>
        </li>)}</ul>
        {items.some(item => !seen.has(item.id)) && <button className="secondary-btn" onClick={() => mark(items.map(i=>i.id))}>Mark all as read</button>}
      </>}
  </section>
}
