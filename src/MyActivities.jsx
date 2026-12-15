import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { VolunteerRecord } from './Completion.jsx'
import { activityGroup, canWithdraw, showRecord } from './volunteer.js'
import Icon from './Icon.jsx'

const filters = ['All registrations', 'Upcoming', 'Unconfirmed', 'In progress', 'Ended', 'Completed', 'Withdrawn', 'Canceled']
const changes = { completed: 'Activity completed', canceled: 'Activity canceled', approved: 'Schedule approved', rejected: 'Schedule rejected', rescheduled: 'New schedule submitted' }

// Since migration 09 there are two foreign keys to events. The single-column
// relation also covers individual hosts, whose organization_id is null.
const columns = 'id,event_id,status,volunteer_name,events!event_registrations_event_id_fkey(title,location,starts_at,ends_at,review_status,lifecycle_status)'

async function loadActivities(userId, signal) {
  const result = await supabase.from('event_registrations').select(columns)
    .eq('user_id', userId).order('updated_at', { ascending: false }).abortSignal(signal)
  if (result.error) throw result.error
  const registrations = result.data
  const ids = registrations.filter(row => row.status === 'registered').map(row => row.event_id)
  if (!ids.length) return { registrations, announcements: [], updates: [] }

  const [announcements, updates] = await Promise.all([
    supabase.from('announcements').select('id,event_id,message,created_at')
      .in('event_id', ids).order('created_at', { ascending: false }).abortSignal(signal),
    supabase.from('event_updates').select('id,event_id,update_type,starts_at,ends_at,created_at')
      .in('event_id', ids).order('created_at', { ascending: false }).abortSignal(signal)
  ])
  return {
    registrations, announcements: announcements.data || [], updates: updates.data || [],
    updatesFailed: !!(announcements.error || updates.error)
  }
}

function Registration({ row, data, revision, busy, withdraw }) {
  const event = row.events
  const group = activityGroup(row)
  const registered = row.status === 'registered'
  const announcements = data.announcements.filter(a => a.event_id === row.event_id)
  const updates = data.updates.filter(u => u.event_id === row.event_id)
  return <article className="work-card registration-record">
    <div className="section-heading">
      <h3>{event?.title || 'Activity unavailable'}</h3>
      <div className="record-status">
        <span className="status-tag">{registered ? 'Registered' : 'Withdrawn'}</span>
        {registered && <span className={'status-tag ' + (group === 'Unconfirmed' ? 'review-pending' : 'status-' + group.toLowerCase().replaceAll(' ', '-'))}>{group}</span>}
      </div>
    </div>
    {event && <>
      <div className="record-facts">
        <p className="location"><Icon name="calendar" size={18}/>{displayManila(event.starts_at)} – {displayManila(event.ends_at)} · PHT</p>
        <p className="location"><Icon name="pin" size={18}/>{event.location}</p>
      </div>
      {event.lifecycle_status === 'canceled'
        ? <p className="notice warning-note">The host canceled this activity. Do not attend.</p>
        : event.review_status !== 'approved' && <p className="notice warning-note">
          {event.review_status === 'rejected' ? 'The new schedule was rejected.' : 'The new schedule is awaiting review.'} Wait for an approved schedule before attending.
        </p>}
    </>}
    {registered && <>
      {announcements.length > 0 && <div className="announcement-block">
        <h4><Icon name="speaker" size={18}/> Organizer announcements</h4>
        {announcements.map(a => <div key={a.id}>
          <p className="event-instructions">{a.message}</p>
          <small><time dateTime={a.created_at}>{displayManila(a.created_at)}</time> · PHT</small>
        </div>)}
      </div>}
      {updates.length > 0 && <details>
        <summary>Schedule history · {changes[updates[0].update_type]}</summary>
        {updates.map(u => <div key={u.id}>
          <p><strong>{changes[u.update_type]}</strong> · {displayManila(u.created_at)}</p>
          {u.update_type !== 'canceled' && <p>{displayManila(u.starts_at)} – {displayManila(u.ends_at)}</p>}
        </div>)}
      </details>}
      {showRecord(row) && <VolunteerRecord registration={row} revision={revision}/>}
    </>}
    <div className="work-actions">
      {event?.review_status === 'approved' && <a className="secondary-btn" href={'#activity/' + row.event_id}>View activity</a>}
      {canWithdraw(row) && <button className="danger-btn" disabled={!!busy} onClick={() => withdraw(row)}>
        {busy === row.id ? 'Withdrawing…' : 'Withdraw registration'}
      </button>}
    </div>
  </article>
}

export default function MyActivities({ user }) {
  const [data, setData] = useState(null)
  const [filter, setFilter] = useState(filters[0])
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    const changed = () => setRevision(n => n + 1)
    window.addEventListener('eclean-participation-changed', changed)
    window.addEventListener('eclean-events-changed', changed)
    return () => {
      window.removeEventListener('eclean-participation-changed', changed)
      window.removeEventListener('eclean-events-changed', changed)
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError('')
    loadActivities(user.id, controller.signal)
      .then(rows => { if (!controller.signal.aborted) setData(rows) })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load your registrations. Refresh to try again.') })
    return () => controller.abort()
  }, [user.id, revision])

  async function withdraw(row) {
    if (busy || !window.confirm('Withdraw from “' + row.events.title + '”? You will stop receiving announcements.')) return
    setBusy(row.id)
    setError('')
    setMessage('')
    try {
      const result = await supabase.rpc('set_event_registration', { p_event: row.event_id, p_join: false })
      if (result.error) throw result.error
      setMessage('Registration withdrawn. You can find this activity under Withdrawn.')
      window.dispatchEvent(new Event('eclean-participation-changed'))
    } catch {
      setError('Unable to withdraw. Refresh to check the schedule and registration status.')
    } finally {
      setBusy(null)
    }
  }

  const visible = data?.registrations.filter(row => filter === filters[0] || activityGroup(row) === filter)
  return <section id="participation" aria-label="Volunteer participation">
    <div className="panel-heading">
      <h2>My activities</h2>
      <p>Check schedules, host updates and attendance. Find reports and certificates under Completed. All times are Philippine time.</p>
    </div>
    <div className="section-heading record-filter">
      <label>Registration status
        <select value={filter} onChange={e => setFilter(e.target.value)}>
          {filters.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>
      <button className="secondary-btn" disabled={!!busy || (!data && !error)} onClick={() => { setRevision(n => n + 1); setMessage('') }}>
        <Icon name="refresh" size={18}/>Refresh activities and updates
      </button>
    </div>
    {error && <p role="alert" className="work-message">{error}</p>}
    {message && <p role="status" className="work-message">{message}</p>}
    {!data && !error && <p role="status">Loading registrations…</p>}
    {data?.updatesFailed && <p className="work-message" role="alert">Some announcements or schedule changes could not load. Refresh before attending.</p>}
    {data && !data.registrations.length && <div className="empty">
      <h3>No registrations yet</h3><p>Find an approved activity to start volunteering.</p>
      <a className="primary-btn" href="#events">Explore activities</a>
    </div>}
    {data?.registrations.length > 0 && !visible.length && <div className="empty" role="status">
      <p>No registrations match this status.</p>
      <button className="secondary-btn" onClick={() => setFilter(filters[0])}>Show all registrations</button>
    </div>}
    {visible?.length > 0 && <p className="count" role="status">
      {visible.length} {visible.length === 1 ? 'registration' : 'registrations'}
    </p>}
    {visible?.map(row => <Registration key={row.id} row={row} data={data} revision={revision} busy={busy} withdraw={withdraw}/>)}
  </section>
}
