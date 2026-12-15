import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { registrationRows } from './host-records.js'
import { csvCell } from './records.js'
import Icon from './Icon.jsx'

function Roster({ rows, eventId }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [limit, setLimit] = useState(25)
  const needle = query.trim().toLowerCase()
  const matches = rows.filter(row => (!status || row.status === status) && row.volunteer_name.toLowerCase().includes(needle))

  function download() {
    const cells = [['Volunteer', 'Registration'], ...matches.map(row => [row.volunteer_name, row.status])]
    const csv = cells.map(row => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'eclean-participants-' + eventId + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  if (!rows.length) return <p className="empty" role="status">No participants yet.</p>
  return <>
    <div className="form-two">
      <label>Search volunteers<input type="search" value={query} onChange={e => { setQuery(e.target.value); setLimit(25) }}/></label>
      <label>Registration status<select value={status} onChange={e => { setStatus(e.target.value); setLimit(25) }}>
        <option value="">All registrations</option>
        <option value="registered">Registered</option>
        <option value="withdrawn">Withdrawn</option>
      </select></label>
    </div>
    {!matches.length ? <p className="empty" role="status">No matching volunteers.</p> : <>
      <p className="count" role="status">Showing {Math.min(limit, matches.length)} of {matches.length} {matches.length === 1 ? 'registration' : 'registrations'}</p>
      <ul className="participant-list">{matches.slice(0, limit).map(row => <li key={row.id}>
        <strong>{row.volunteer_name}</strong>
        <span className={'status-tag ' + (row.status === 'registered' ? 'review-approved' : '')}>{row.status}</span>
      </li>)}</ul>
      <div className="work-actions">
        {matches.length > limit && <button type="button" className="secondary-btn" onClick={() => setLimit(limit + 25)}>Show more</button>}
        <button type="button" className="secondary-btn" onClick={download}><Icon name="download" size={18}/>Download participant CSV ({matches.length})</button>
      </div>
      <p className="field-help">The export includes all matching names and registration statuses. Keep this file private.</p>
    </>}
  </>
}

export default function ParticipantManager({ event, onCount, revision }) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [refresh, setRefresh] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    if (!open) return
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setLoading(true)
      setError('')
      try {
        const [rows, announcements] = await Promise.all([
          registrationRows(supabase, event.id, { signal }),
          supabase.from('announcements').select('id,message,created_at').eq('event_id', event.id)
            .order('created_at', { ascending: false }).abortSignal(signal)
        ])
        if (signal.aborted) return
        if (announcements.error) throw announcements.error
        setData({ rows, announcements: announcements.data })
        onCount(rows.filter(row => row.status === 'registered').length)
      } catch {
        if (!signal.aborted) {
          setError('Participant records are unavailable. Check your access and refresh the list.')
          setData(null)
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [open, event.id, refresh, revision, onCount])

  async function post(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const message = String(new FormData(form).get('message')).trim()
    setError('')
    setMessage('')
    if (message.length < 3) {
      setError('Enter an announcement with at least three characters.')
      return
    }
    setBusy(true)
    try {
      const result = await supabase.from('announcements').insert({ event_id: event.id, message })
      if (result.error) throw result.error
      form.reset()
      setMessage('Announcement published.')
      setRefresh(n => n + 1)
      window.dispatchEvent(new Event('eclean-participation-changed'))
    } catch {
      setError('Could not confirm publication. Refresh the list before trying again.')
    } finally {
      setBusy(false)
    }
  }

  const canPost = event.review_status === 'approved' && event.lifecycle_status === 'scheduled'
  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary><Icon name="users" size={18}/> Participants and announcements</summary>
    <section className="host-section">
      <div className="section-heading">
        <h4>Participant list</h4>
        <button className="secondary-btn" disabled={loading || busy} onClick={() => { setMessage(''); setRefresh(n => n + 1) }}>
          <Icon name="refresh" size={18}/>Refresh participant list
        </button>
      </div>
      {loading && <p role="status">Loading participants…</p>}
      {data && <Roster rows={data.rows} eventId={event.id}/>}
      {!data && error && <p role="alert" className="work-message">{error}</p>}
    </section>
    {(canPost || data) && <section className="host-section host-divider">
      <h4>Announcements</h4>
      {canPost && <form className="work-form" onSubmit={post}>
        <label>Announcement to registered volunteers
          <textarea name="message" minLength={3} maxLength={1500} readOnly={busy} required/>
        </label>
        <button className="primary-btn" disabled={busy}>{busy ? 'Publishing…' : 'Publish announcement'}</button>
      </form>}
      {message && <p role="status" className="work-message">{message}</p>}
      {data && error && <p role="alert" className="work-message">{error}</p>}
      {data && !data.announcements.length && !loading && <p className="field-help">No announcements yet.</p>}
      {data?.announcements.map(a => <div className="host-update" key={a.id}>
        <time className="field-help" dateTime={a.created_at}>{displayManila(a.created_at)} · Philippine time</time>
        <p className="event-instructions">{a.message}</p>
      </div>)}
    </section>}
  </details>
}
