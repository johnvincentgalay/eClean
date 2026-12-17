import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { eventSchedule, managedOrganizations, manilaInput, readEventDraft, revisionDraft, saveEventDraft } from './host-event.js'
import { activityStatus } from './workspace-navigation.js'
import EventForm from './EventForm.jsx'
import { documentColumns } from './event-documents.js'
import { EventDocuments } from './EventDocuments.jsx'
import ParticipantManager from './ParticipantManager.jsx'
import { CompletionManager } from './Completion.jsx'
import { Metrics } from './Dashboards.jsx'
import { withFeedback } from './feedback.js'
import Icon from './Icon.jsx'

// Migration 09 adds a second FK to events. Use the event-only FK for both host types.
const columns = 'id,organization_id,title,category,location,starts_at,ends_at,capacity,review_status,lifecycle_status,registrants:event_registrations!event_registrations_event_id_fkey(count)'

export default function EventWorkspace({ organizations, memberships, user, create = false }) {
  const eligible = managedOrganizations(organizations, memberships, user.id)
  const [message, setMessage] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [events, setEvents] = useState(null)
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(false)
  const [revision, setRevision] = useState(0)
  const orgIds = eligible.map(org => org.id).join(',')

  useEffect(() => {
    const refresh = () => setRevision(n => n + 1)
    window.addEventListener('eclean-events-changed', refresh)
    return () => window.removeEventListener('eclean-events-changed', refresh)
  }, [])

  useEffect(() => {
    if (create) return
    const controller = new AbortController()
    const signal = controller.signal
    async function load() {
      setLoading(true)
      setFailed(false)
      try {
        const own = 'and(organization_id.is.null,creator_id.eq.' + user.id + ')'
        const scope = orgIds ? own + ',organization_id.in.(' + orgIds + ')' : own
        const rows = []
        do {
          const result = await supabase.from('events').select(columns + documentColumns, { count: 'exact' }).or(scope)
            .eq('registrants.status', 'registered').order('created_at', { ascending: false }).order('id')
            .range(rows.length, rows.length + 99).abortSignal(signal)
          if (signal.aborted) return
          if (result.error) throw result.error
          rows.push(...result.data)
          if (!result.data.length || rows.length >= result.count || result.count == null) break
        } while (true)
        const reviewed = await withFeedback(rows, 'event', signal)
        if (!signal.aborted) setEvents(reviewed)
      } catch {
        if (!signal.aborted) {
          setFailed(true)
          setEvents(null)
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [create, user.id, orgIds, revision])

  function created() {
    setQuery('')
    setStatus('all')
    setMessage('Event submitted for review. It will appear publicly after approval.')
    window.dispatchEvent(new Event('eclean-events-changed'))
    if (window.location.hash === '#event-create') window.location.hash = '#event-workspace'
  }

  const host = event => event.organization_id ? eligible.find(org => org.id === event.organization_id)?.name : 'Individual host'
  const visible = (events || []).filter(event => {
    const state = event.lifecycle_status === 'scheduled' ? event.review_status : event.lifecycle_status
    return (status === 'all' || status === state) &&
      [event.title, event.location, event.category, host(event)].join(' ').toLowerCase().includes(query.trim().toLowerCase())
  })

  return <section id="event-workspace" aria-label="Event management">
    <div className="panel-heading">
      <div className="section-heading">
        <h2>{create ? 'Create an event' : 'My events'}</h2>
        {create ? <a href="#event-workspace" className="secondary-btn"><Icon name="back" size={18}/>Back to my events</a>
          : <a href="#event-create" className="primary-btn" onClick={() => setMessage('')}><Icon name="plus" size={18}/>Create an event</a>}
      </div>
      <p>{create ? 'Host individually or on behalf of an approved organization.' : 'Check review decisions, coordinate volunteers and record event outcomes.'}</p>
    </div>
    {create ? <EventForm userId={user.id} eligible={eligible} onCreated={created}/> : <>
      {message && <p className="work-message" role="status">{message}</p>}
      <div className="filters">
        <label>Search my events<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Title, host, activity or location"/></label>
        <label>Event status<select value={status} onChange={e => setStatus(e.target.value)}>
          <option value="all">All events</option>
          <option value="pending">Pending review</option>
          <option value="approved">Approved (not completed)</option>
          <option value="rejected">Rejected</option>
          <option value="completed">Completed</option>
          <option value="canceled">Canceled</option>
        </select></label>
      </div>
      <div className="section-heading">
        <span className="count" role="status">{loading ? 'Loading events…' : events && visible.length + (visible.length === 1 ? ' event' : ' events')}</span>
        <button className="secondary-btn" disabled={loading} onClick={() => { setMessage(''); setRevision(n => n + 1) }}>
          <Icon name="refresh" size={18}/>Refresh events
        </button>
      </div>
      {failed && <p className="work-message" role="alert">Could not load your events. Check your connection and refresh events.</p>}
      {!!events && !visible.length && <div className="empty directory-empty">
        {!events.length ? <><strong>No events yet</strong><p>Choose Create an event to start planning your first activity.</p></>
          : <><strong>No matching events</strong><button className="secondary-btn" onClick={() => { setStatus('all'); setQuery('') }}>Clear filters</button></>}
      </div>}
      {visible.map(event => <HostEvent key={event.id} event={event} host={host(event)} userId={user.id} revision={revision}/>)}
      {eligible.length > 0 && <h3 className="work-heading">Organization summaries</h3>}
      {eligible.map(org => <OrganizationSummary key={org.id} org={org}/>)}
    </>}
  </section>
}

function OrganizationSummary({ org }) {
  const [open, setOpen] = useState(false)
  return <details className="work-card" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary><Icon name="users" size={18}/> {org.name} · Activity overview</summary>
    {open && <Metrics scope="organization" orgId={org.id}/>}
  </details>
}

function HostEvent({ event, host, userId, revision }) {
  const [count, setCount] = useState(event.registrants?.[0]?.count ?? 0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const status = activityStatus(event)
  const scheduled = event.lifecycle_status === 'scheduled'
  const approved = event.review_status === 'approved'
  useEffect(() => setCount(event.registrants?.[0]?.count ?? 0), [event])

  async function update(changes, success) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await supabase.from('events').update(changes).eq('id', event.id)
        .eq('starts_at', event.starts_at).eq('ends_at', event.ends_at)
        .eq('review_status', event.review_status).select('id').single()
      if (result.error) throw result.error
      setMessage(success)
      window.dispatchEvent(new Event('eclean-events-changed'))
    } catch (err) {
      setError(err.code === '23514' && changes.lifecycle_status === 'canceled'
        ? 'Remove private photo drafts under Attendance and event completion before canceling.'
        : 'Could not update this event. Refresh events to check its status and your access.')
    } finally {
      setBusy(false)
    }
  }

  function reschedule(e) {
    e.preventDefault()
    try {
      const schedule = eventSchedule(new FormData(e.currentTarget), event)
      update({ ...schedule, review_status: 'pending' }, 'New schedule submitted for review.')
    } catch (err) {
      setMessage('')
      setError(err.message)
    }
  }

  function cancel() {
    if (window.confirm('Cancel “' + event.title + '”? Participants will see the cancellation. This cannot be undone.')) {
      update({ lifecycle_status: 'canceled' }, 'Event canceled.')
    }
  }

  async function revise() {
    if (Object.keys(readEventDraft(userId)).length && !window.confirm('Replace your existing draft with this event?')) return
    setBusy(true)
    setError('')
    try {
      const { data, error } = await supabase.from('events')
        .select('description,supplies,participant_instructions,safety_plan,waste_handover_plan')
        .eq('id', event.id).eq('review_status', 'rejected').eq('lifecycle_status', 'scheduled').single()
      if (error) throw error
      const saved = saveEventDraft(userId, revisionDraft({ ...event, ...data }))
      if (saved) window.location.hash = '#event-create'
      else setError('Draft storage is unavailable. Create a new event and enter the revised details.')
    } catch {
      setError('Could not copy the submission. Refresh events and try again.')
    } finally {
      setBusy(false)
    }
  }

  return <article className="work-card host-event" aria-labelledby={'host-title-' + event.id}>
    <header className="section-heading">
      <div>
        <h3 id={'host-title-' + event.id}>{event.title}</h3>
        <p className="field-help"><strong>{host}</strong> · {event.category}</p>
      </div>
      <div className="record-status">
        {scheduled && <span className={'status-tag review-' + event.review_status}>{event.review_status === 'pending' ? 'Pending review' : event.review_status === 'rejected' ? 'Rejected' : 'Approved'}</span>}
        {(!scheduled || approved) && <span className={'status-tag status-' + status.toLowerCase().replaceAll(' ', '-')}>{status}</span>}
      </div>
    </header>
    <dl className="review-facts host-facts">
      <div>
        <dt><Icon name="calendar" size={18}/> Schedule · Philippine time</dt>
        <dd><time dateTime={event.starts_at}>{displayManila(event.starts_at)}</time><br/>
          to <time dateTime={event.ends_at}>{displayManila(event.ends_at)}</time></dd>
      </div>
      <div>
        <dt><Icon name="pin" size={18}/> Meeting location</dt>
        <dd>{event.location}</dd>
      </div>
      <div>
        <dt><Icon name="users" size={18}/> Capacity</dt>
        <dd><strong>{count} / {event.capacity} registered</strong></dd>
      </div>
    </dl>
    {scheduled && !approved && status !== 'Upcoming' &&
      <p className="notice">The start time passed without approval. This schedule can no longer be published.</p>}
    {scheduled && !approved && status === 'Upcoming' &&
      <p className="field-help">This event is hidden from the public directory.</p>}
    {scheduled && event.review_status === 'rejected' && <>
      <p className="notice warning-note"><strong>What needs to change</strong><br/>
        {event.correction || 'No host note is available. Ask the reviewer for details before resubmitting.'}</p>
      <p>Revise a copy to submit new details for review. The original decision stays on record. Existing registrations stay with this event.</p>
      <div className="work-actions"><button className="secondary-btn" disabled={busy} onClick={revise}>Revise as a new event</button></div>
    </>}
    {!!event.event_documents?.length && <EventDocuments event={event}/>}
    <ParticipantManager event={event} onCount={setCount} revision={revision}/>
    <CompletionManager event={event}/>
    {scheduled && status === 'Upcoming' && <details>
      <summary><Icon name="clock" size={18}/> Reschedule (requires review again)</summary>
      <p className="notice">The event stays out of the directory until the new schedule is approved. Existing registrations carry over.</p>
      <form className="work-form" key={event.starts_at + event.ends_at} onSubmit={reschedule}>
        <div className="form-two">
          <label>New start (Philippine time)<input type="datetime-local" name="start" min={manilaInput(Date.now())} defaultValue={manilaInput(event.starts_at)} required/></label>
          <label>New end (Philippine time)<input type="datetime-local" name="end" defaultValue={manilaInput(event.ends_at)} required/></label>
        </div>
        <button className="primary-btn" disabled={busy}>Submit new schedule</button>
      </form>
    </details>}
    {error && <p className="work-message" role="alert">{error}</p>}
    {message && <p className="work-message" role="status">{message}</p>}
    {(approved || scheduled) && <footer className="work-actions host-actions">
      {approved && <a className="secondary-btn" href={'#activity/' + event.id}>
        <Icon name="file" size={18}/>View public details
      </a>}
      {scheduled && <button className="secondary-btn danger-btn" disabled={busy} onClick={cancel}>
        <Icon name="close" size={18}/>Cancel event
      </button>}
    </footer>}
  </article>
}
