import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import SuggestionDetails from './SuggestionDetails.jsx'
import { MetricSummary, useMetrics } from './Metrics.jsx'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { parseParticipantInstructions, participantFields } from './participant-arrangements.js'
import { managedOrganizations } from './host-event.js'
import { eventConflict, reviewNote, suggestionFlags } from './moderation.js'

export { Metrics } from './Metrics.jsx'

const queues = {
  organization: { label: 'Organizations', metric: 'pending_organizations', table: 'organizations', columns: 'id,name,description,created_at' },
  event: {
    label: 'Events', metric: 'pending_events', table: 'events',
    columns: 'id,title,description,creator_id,organization_id,organizations(name),category,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,created_at'
  },
  suggestion: { label: 'Location suggestions', metric: 'pending_suggestions', table: 'location_suggestions', columns: 'id,location,category,description,created_at' },
  history: { label: 'Review history', table: 'review_history', columns: 'id,target_type,target_label,decision,note,reviewer_id,created_at' }
}
const pageSize = 10

function EventReview({ event }) {
  const arrangements = parseParticipantInstructions(event.participant_instructions)
  const facts = [
    ['Host', event.organizations?.name || (event.organization_id ? 'Organization' : 'Individual organizer')],
    ['Activity', event.category], ['Location', event.location], ['Capacity', event.capacity + (event.capacity === 1 ? ' volunteer' : ' volunteers')],
    ['Start in Manila', displayManila(event.starts_at)], ['End in Manila', displayManila(event.ends_at)],
    ['Site permission', event.permission_confirmed ? 'Confirmed by organizer' : 'Not confirmed'],
    ['Supplies and equipment', event.supplies],
    ...participantFields.map(([key, label]) => [label, arrangements[key] || 'Check the full instructions below'])
  ]
  return <>
    <dl className="review-facts">{facts.map(([label, value]) =>
      <div key={label}><dt>{label}</dt><dd className="event-instructions">{value}</dd></div>
    )}</dl>
    <p className="event-instructions"><strong>Participant instructions</strong><br/>{arrangements.instructions}</p>
    <p className="event-instructions"><strong>Safety and supervision</strong><br/>{event.safety_plan}</p>
    <p className="event-instructions">
      <strong>{event.category === 'Cleanup drive' ? 'Waste handover' : 'Materials and site care'}</strong><br/>{event.waste_handover_plan}
    </p>
  </>
}

function HistoryEntry({ item, userId }) {
  return <article className="work-card">
    <div className="section-heading">
      <h3>{item.target_label}</h3>
      <span className={'status-tag review-' + item.decision}>{item.decision}</span>
    </div>
    <p>{item.target_type} · {displayManila(item.created_at)} · {item.reviewer_id === userId ? 'Reviewed by you' : 'Reviewed by another administrator'}</p>
    <p className="event-instructions">{item.note || 'No note recorded'}</p>
    <details><summary>Audit reference</summary><p>Reviewer ID <code>{item.reviewer_id}</code></p></details>
  </article>
}

function Submission({ item, tab, userId, managed, busy, setBusy, onSuccess }) {
  const [error, setError] = useState('')
  const label = item.name || item.title || item.location
  const conflict = tab === 'event' && eventConflict(item, userId, managed)
  const started = tab === 'event' && Date.parse(item.starts_at) <= Date.now()

  async function review(e) {
    e.preventDefault()
    const decision = e.nativeEvent.submitter?.value
    if (busy || conflict || !['approved', 'rejected'].includes(decision)) return
    const form = e.currentTarget
    const fields = new FormData(form)
    setError('')
    let note
    try {
      note = reviewNote(decision, fields.get('note'), fields.get('flag') || '')
    } catch (err) {
      setError(err.message)
      form.elements.note.focus()
      return
    }
    if (decision === 'approved' && tab === 'event' && Date.parse(item.starts_at) <= Date.now()) {
      setError('This activity has already started and cannot be approved.')
      return
    }
    const action = decision === 'approved' ? 'Approve' : 'Reject'
    if (!window.confirm(action + ' “' + label + '”? This decision will be saved to review history.')) return
    setBusy(true)
    try {
      const result = await supabase.rpc('review_submission', { p_type: tab, p_id: item.id, p_decision: decision, p_note: note })
      if (result.error) throw result.error
      onSuccess(label + ' was ' + decision + '.')
    } catch {
      setError('Could not confirm this decision. Refresh the queue and check review history before retrying.')
    } finally {
      setBusy(false)
    }
  }

  return <article className="work-card">
    <div className="section-heading">
      <h3>{label}</h3>
      <span className="status-tag review-pending">Pending review</span>
    </div>
    <p className="field-help">Submitted {displayManila(item.created_at)}{tab === 'suggestion' && ' · ' + item.category}</p>
    {tab === 'suggestion'
      ? <SuggestionDetails description={item.description}/>
      : <p className="event-instructions">{item.description}</p>}
    {tab === 'event' && <EventReview event={item}/>}
    {conflict ? <p className="notice">You created or manage this event. Another administrator must review it.</p> :
      <form className="work-form" onSubmit={review}>
        {tab === 'suggestion' && <label>Flag for review history (optional)
          <select name="flag" defaultValue="">
            <option value="">No flag</option>
            {suggestionFlags.map(flag => <option key={flag}>{flag}</option>)}
          </select>
        </label>}
        <label>Review note (required for rejection)
          <textarea name="note" maxLength={1000} placeholder="Explain your decision without sharing personal details."/>
        </label>
        {started && <p className="notice">The scheduled start has passed. This event cannot be approved.</p>}
        {error && <p className="work-message" role="alert">{error}</p>}
        <div className="work-actions">
          <button className="primary-btn" type="submit" value="approved" disabled={busy || started}>Approve</button>
          <button className="secondary-btn danger-btn" type="submit" value="rejected" disabled={busy}>Reject</button>
        </div>
      </form>}
  </article>
}

export default function AdminDashboard({ user, organizations, memberships, onReview }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [tab, setTab] = useState('organization')
  const [page, setPage] = useState(0)
  const totals = useMetrics('admin', null, revision)
  const managed = managedOrganizations(organizations, memberships, user.id)

  useEffect(() => {
    const controller = new AbortController()
    setRows(null)
    setError('')
    async function load() {
      const { table, columns } = queues[tab]
      let query = supabase.from(table).select(columns)
      if (tab !== 'history') query = query.eq('review_status', 'pending')
      if (tab === 'event') query = query.eq('lifecycle_status', 'scheduled')
      // Read one lookahead row so an exact multiple of pageSize has no empty next page.
      const result = await query.order('created_at', { ascending: tab !== 'history' }).order('id')
        .range(page * pageSize, (page + 1) * pageSize).abortSignal(controller.signal)
      if (result.error) throw result.error
      if (controller.signal.aborted) return
      if (!result.data.length && page > 0) setPage(page - 1)
      else setRows(result.data)
    }
    load().catch(() => { if (!controller.signal.aborted) setError('Unable to load these submissions. Refresh to try again.') })
    return () => controller.abort()
  }, [tab, page, revision])

  function recorded(message) {
    setMessage(message)
    setRevision(n => n + 1)
    if (tab === 'organization') onReview?.()
    if (tab === 'event') window.dispatchEvent(new Event('eclean-events-changed'))
  }

  return <section id="admin-workspace" aria-label="Administrator dashboard">
    <div className="panel-heading">
      <h2>Administrator dashboard</h2>
      <p>Review submissions before publication. Platform approval does not grant government permission or certify safety. All times are Philippine time.</p>
    </div>
    <MetricSummary scope="admin" state={totals}/>
    <div className="workspace-nav review-nav" role="group" aria-label="Review queue filters">
      {Object.entries(queues).map(([value, queue]) => <button key={value} disabled={busy} aria-pressed={tab === value}
        className={tab === value ? 'primary-btn' : 'secondary-btn'}
        onClick={() => { setTab(value); setPage(0); setMessage('') }}>
        {queue.label}{totals.data?.[queue.metric] != null && ' (' + totals.data[queue.metric] + ')'}
      </button>)}
      <button className="secondary-btn" disabled={busy} onClick={() => { setRevision(n => n + 1); setMessage('') }}>
        <Icon name="refresh" size={18}/>Refresh
      </button>
    </div>
    {error && <p className="work-message" role="alert">{error}</p>}
    {message && <p className="work-message" role="status">{message}</p>}
    {!rows && !error && <p className="empty" role="status">Loading review workspace…</p>}
    {rows?.length === 0 && <p className="empty">{tab === 'history' ? 'No recorded decisions yet.' : 'No pending submissions.'}</p>}
    {rows?.length > 0 && <p className="section-heading field-help">
      {tab === 'history' ? 'Most recent decisions first.' : 'Oldest submissions first. Decisions are recorded in review history.'}
    </p>}
    {rows?.slice(0, pageSize).map(item => tab === 'history'
      ? <HistoryEntry key={item.id} item={item} userId={user.id}/>
      : <Submission key={item.id} item={item} tab={tab} userId={user.id} managed={managed}
          busy={busy} setBusy={setBusy} onSuccess={recorded}/>)}
    {(page > 0 || rows?.length > pageSize) && <div className="work-actions">
      <button className="secondary-btn" disabled={busy || page === 0} onClick={() => setPage(n => n - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button className="secondary-btn" disabled={busy || !rows || rows.length <= pageSize} onClick={() => setPage(n => n + 1)}>Next</button>
    </div>}
  </section>
}
