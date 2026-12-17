import { useEffect, useRef, useState } from 'react'
import LocationPhoto from './LocationPhoto.jsx'
import { markOwnSuggestions, shareCorrections, locationUploads } from './feedback.js'
import Icon from './Icon.jsx'
import SuggestionDetails from './SuggestionDetails.jsx'
import { MetricSummary, useMetrics } from './Metrics.jsx'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { parseParticipantInstructions, participantFields } from './participant-arrangements.js'
import { managedOrganizations } from './host-event.js'
import { eventConflict, reviewNote, suggestionFlags } from './moderation.js'
import { documentColumns, documentsEnabled } from './event-documents.js'
import { EventDocuments } from './EventDocuments.jsx'

export { Metrics } from './Metrics.jsx'

const queues = {
  event: {
    label: 'Events', icon: 'calendar', metric: 'pending_events', table: 'events',
    columns: 'id,title,description,creator_id,organization_id,organizations(name),category,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,created_at' + documentColumns
  },
  organization: { label: 'Organizations', icon: 'users', metric: 'pending_organizations', table: 'organizations', columns: 'id,name,description,created_by,created_at' },
  suggestion: { label: 'Location suggestions', icon: 'pin', metric: 'pending_suggestions', table: 'location_suggestions', columns: 'id,location,category,description,created_at' },
  history: { label: 'Review history', icon: 'clock', table: 'review_history', columns: 'id,target_type,target_label,decision,note,reviewer_id,created_at' }
}
const pageSize = 10

function EventReview({ event }) {
  const arrangements = parseParticipantInstructions(event.participant_instructions)
  const facts = [
    ['Host', event.organizations?.name || (event.organization_id ? 'Organization' : 'Individual organizer')],
    ['Activity', event.category], ['Location', event.location], ['Capacity', event.capacity + (event.capacity === 1 ? ' volunteer' : ' volunteers')],
    ['Start in Manila', displayManila(event.starts_at)], ['End in Manila', displayManila(event.ends_at)]
  ]
  const participants = [
    ['Participant instructions', arrangements.instructions],
    ['Supplies and equipment', event.supplies],
    ...participantFields.map(([key, label]) => [label, arrangements[key] || 'Check the participant instructions above'])
  ]
  return <>
    {[
      ['Event details', 'calendar', facts],
      ['Participant arrangements', 'users', participants]
    ].map(([title, icon, fields]) => <section className="review-evidence" key={title}>
      <h4><Icon name={icon} size={18}/>{title}</h4>
      <dl className="review-facts">{fields.map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd className="event-instructions">{value}</dd></div>
      )}</dl>
    </section>)}
    <section className="review-evidence">
      <h4><Icon name="shield" size={18}/>Safety and site care</h4>
      <dl className="review-facts review-safety">
        <div><dt>Site permission</dt><dd>{event.permission_confirmed ? 'Confirmed by organizer' : 'Not confirmed'}</dd></div>
        <div><dt>Safety and supervision</dt><dd className="event-instructions">{event.safety_plan}</dd></div>
        <div>
          <dt>{event.category === 'Cleanup drive' ? 'Waste handover' : 'Materials and site care'}</dt>
          <dd className="event-instructions">{event.waste_handover_plan}</dd>
        </div>
      </dl>
    </section>
  </>
}

function HistoryEntry({ item, userId }) {
  return <article className="work-card" aria-labelledby={'history-' + item.id}>
    <div className="section-heading">
      <h3 id={'history-' + item.id}>{item.target_label}</h3>
      <div className="record-status">
        <span className="tag"><Icon name={queues[item.target_type]?.icon} size={18}/>{item.target_type}</span>
        <span className={'status-tag review-' + item.decision}>{item.decision}</span>
      </div>
    </div>
    <p className="field-help">{item.reviewer_id === userId ? 'Reviewed by you' : 'Reviewed by another administrator'} · {displayManila(item.created_at)}</p>
    <div>
      <h4>Review note</h4>
      <p className="event-instructions">{item.note || 'No note recorded'}</p>
    </div>
    <details><summary>Audit reference</summary><p>Reviewer ID <code>{item.reviewer_id}</code></p></details>
  </article>
}

function Submission({ item, tab, userId, managed, busy, setBusy, onSuccess }) {
  const [error, setError] = useState('')
  const [noteError, setNoteError] = useState('')
  const label = item.name || item.title || item.location
  const saving = busy === item.id
  const conflict = tab === 'event' ? eventConflict(item, userId, managed)
    : tab === 'organization' ? item.created_by === userId : item.own
  const shared = shareCorrections && tab !== 'suggestion'
  const started = tab === 'event' && Date.parse(item.starts_at) <= Date.now()

  async function review(e) {
    e.preventDefault()
    const decision = e.nativeEvent.submitter?.value
    if (busy || conflict || !['approved', 'rejected'].includes(decision)) return
    const form = e.currentTarget
    const fields = new FormData(form)
    setError('')
    setNoteError('')
    let note
    try {
      note = reviewNote(decision, fields.get('note'), fields.get('flag') || '')
    } catch (err) {
      setNoteError(err.message)
      form.elements.note.focus()
      return
    }
    if (decision === 'approved' && tab === 'event' && Date.parse(item.starts_at) <= Date.now()) {
      setError('This activity has already started and cannot be approved.')
      return
    }
    const publishing = decision === 'approved' && tab === 'event'
    const action = publishing ? 'Confirm and publish' : decision === 'approved' ? 'Approve' : 'Reject'
    const correction = shared && decision === 'rejected'
    const notice = correction ? ' The host will see the rejection reason.' : ''
    const schedule = publishing ? ' for ' + displayManila(item.starts_at) + ' PHT' : ''
    if (!window.confirm(action + ' “' + label + '”' + schedule + '? This decision will be saved to review history.' + notice)) return
    setBusy(item.id)
    try {
      let result
      if (publishing && documentsEnabled) {
        result = await supabase.rpc('confirm_event', { p_event: item.id, p_start: item.starts_at, p_end: item.ends_at, p_note: note })
      } else if (correction) {
        result = await supabase.rpc('request_correction', { p_type: tab, p_id: item.id, p_reason: note })
      } else {
        result = await supabase.rpc('review_submission', { p_type: tab, p_id: item.id, p_decision: decision, p_note: note })
      }
      if (result.error) throw result.error
      onSuccess(label + ' was ' + decision + '.')
    } catch (err) {
      setError(err.code === 'P0002' ? 'This event changed. Refresh the queue and review the latest schedule.'
        : 'Could not confirm this decision. Refresh the queue and check review history before retrying.')
    } finally {
      setBusy(null)
    }
  }

  return <article className="work-card" aria-labelledby={'submission-' + item.id}>
    <div className="section-heading">
      <h3 id={'submission-' + item.id}>{label}</h3>
      <div className="record-status">
        {tab === 'suggestion' && <span className="tag">{item.category}</span>}
        <span className="status-tag review-pending">Pending review</span>
      </div>
    </div>
    <p className="field-help">Submitted {displayManila(item.created_at)}</p>
    {conflict && <p className="notice">You created or manage this submission. Another administrator must review it.</p>}
    {started && !conflict && <p className="notice">The scheduled start has passed. This event cannot be approved.</p>}
    {tab === 'suggestion'
      ? <><SuggestionDetails description={item.description}/>
          {locationUploads && <LocationPhoto item={item} reviewer/>}</>
      : <p className="event-instructions">{item.description}</p>}
    {tab === 'event' && <EventReview event={item}/>}
    {tab === 'event' && !conflict && <EventDocuments event={item}/>}
    {!conflict &&
      <form className="work-form review-decision" onSubmit={review} aria-labelledby={'decision-' + item.id}>
        <h4 id={'decision-' + item.id}>{tab === 'event' ? 'Event confirmation' : 'Review decision'}<span className="sr-only"> for {label}</span></h4>
        {tab === 'event' && <p className="field-help">Check the schedule, site arrangements and any attachments. Confirming makes this event visible to volunteers.</p>}
        {tab === 'suggestion' && <label>Flag for review history (optional)
          <select name="flag" defaultValue="" disabled={saving} onChange={() => setNoteError('')}>
            <option value="">No flag</option>
            {suggestionFlags.map(flag => <option key={flag}>{flag}</option>)}
          </select>
        </label>}
        <label>Review note (required for rejection)
          <textarea name="note" maxLength={1000} readOnly={saving}
            aria-invalid={!!noteError} onChange={() => setNoteError('')}
            aria-describedby={'note-help-' + item.id + (noteError ? ' note-error-' + item.id : '')}/>
        </label>
        <p className="field-help" id={'note-help-' + item.id}>{shared && 'A rejection shares this note with the host. Approval notes stay private. '}Explain what needs to change without sharing personal details. Limit of 1,000 characters{tab === 'suggestion' && ' including the flag'}.</p>
        {noteError && <p id={'note-error-' + item.id} className="work-message" role="alert">{noteError}</p>}
        {error && <p className="work-message" role="alert">{error}</p>}
        {saving && <p className="work-message" role="status">Saving decision…</p>}
        <div className="work-actions">
          <button className="primary-btn" type="submit" value="approved" disabled={!!busy || started}><Icon name="check" size={18}/>{tab === 'event' ? 'Confirm and publish' : 'Approve'}</button>
          <button className="secondary-btn danger-btn" type="submit" value="rejected" disabled={!!busy}><Icon name="close" size={18}/>Reject</button>
        </div>
      </form>}
  </article>
}

export default function AdminDashboard({ user, organizations, memberships, onReview }) {
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(null)
  const [revision, setRevision] = useState(0)
  const [tab, setTab] = useState('event')
  const [page, setPage] = useState(0)
  const confirmation = useRef(null)
  const queueTitle = useRef(null)
  const totals = useMetrics('admin', null, revision)
  const managed = managedOrganizations(organizations, memberships, user.id)
  const history = tab === 'history'

  useEffect(() => {
    if (message) confirmation.current?.focus()
  }, [message])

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
      const items = tab === 'suggestion' ? await markOwnSuggestions(result.data, controller.signal) : result.data
      if (controller.signal.aborted) return
      if (!items.length && page > 0) setPage(page - 1)
      else setRows(items)
    }
    load().catch(() => {
      if (!controller.signal.aborted) setError(tab === 'history'
        ? 'Unable to load review history. Refresh to try again.'
        : 'Unable to load these submissions. Refresh to try again.')
    })
    return () => controller.abort()
  }, [tab, page, revision])

  function recorded(message) {
    setMessage(message)
    setRevision(n => n + 1)
    if (tab === 'organization') onReview?.()
    if (tab === 'event') window.dispatchEvent(new Event('eclean-events-changed'))
  }

  function changePage(next) {
    setMessage('')
    setPage(next)
    queueTitle.current?.focus()
  }

  return <section id="admin-workspace" aria-label="Administrator dashboard">
    <div className="panel-heading">
      <h2>Administrator dashboard</h2>
      <p>Review submissions before publication or look up a past decision. Approval on eClean does not grant government permission or certify safety.</p>
    </div>
    <div className="review-controls">
      <div className="section-heading">
        <h3 tabIndex={-1} ref={queueTitle}>{tab === 'event' ? 'Events awaiting confirmation' : 'Review queue'}</h3>
        <button className="secondary-btn" disabled={!!busy || (!rows && !error)} onClick={() => { setRevision(n => n + 1); setMessage('') }}>
          <Icon name="refresh" size={18}/>Refresh
        </button>
      </div>
      <div className="workspace-nav review-nav" role="group" aria-label="Review queue filters">
        {Object.entries(queues).map(([value, queue]) => <button key={value} disabled={!!busy} aria-pressed={tab === value}
          className={tab === value ? 'primary-btn' : 'secondary-btn'}
          onClick={() => {
            if (value !== tab || page > 0) setRows(null)
            setTab(value)
            setPage(0)
            setMessage('')
          }}>
          <Icon name={queue.icon} size={18}/>
          <span>{queue.label}{totals.data?.[queue.metric] != null && ' (' + totals.data[queue.metric] + ')'}</span>
        </button>)}
      </div>
      <p className="field-help">
        {history ? 'Most recent decisions first.' : 'Oldest submissions first. Decisions are recorded in review history.'} All times are Philippine time.
      </p>
    </div>
    {error && <p className="work-message" role="alert">{error}</p>}
    {message && <p className="work-message" ref={confirmation} tabIndex={-1} role="status">{message}</p>}
    {!rows && !error && <p className="empty" role="status">Loading {queues[tab].label.toLowerCase()}…</p>}
    {rows?.length === 0 && <div className="empty" role="status">
      <Icon name={history ? 'clock' : 'check'} size={20}/>
      <strong>{history ? 'No recorded decisions yet.' : tab === 'event' ? 'No events awaiting confirmation.' : 'No pending submissions.'}</strong>
      <p>{history ? 'Saved approvals and rejections will appear here.' : 'Select another queue or refresh to check again.'}</p>
    </div>}
    {rows?.slice(0, pageSize).map(item => history
      ? <HistoryEntry key={item.id} item={item} userId={user.id}/>
      : <Submission key={item.id} item={item} tab={tab} userId={user.id} managed={managed}
          busy={busy} setBusy={setBusy} onSuccess={recorded}/>)}
    {(page > 0 || rows?.length > pageSize) && <div className="work-actions" role="group" aria-label="Review pages">
      <button className="secondary-btn" disabled={!!busy || page === 0} onClick={() => changePage(page - 1)}>Previous</button>
      <span role="status">Page {page + 1}</span>
      <button className="secondary-btn" disabled={!!busy || !rows || rows.length <= pageSize} onClick={() => changePage(page + 1)}>Next</button>
    </div>}
    <MetricSummary scope="admin" state={totals}/>
  </section>
}
