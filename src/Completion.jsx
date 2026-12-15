import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { attendanceCsv, serviceTime } from './records.js'
import { registrationRows } from './host-records.js'
import { completionArgs } from './event-media.js'
import { Documentation, PhotoLinks, listDrafts, uploadsEnabled } from './EventPhotos.jsx'
import Icon from './Icon.jsx'

const reportColumns = 'event_id,summary,completed_at,media_consent_confirmed,before_photo_url,after_photo_url,before_photo_path,after_photo_path'

async function readReport(eventId, signal) {
  const { data, error } = await supabase.from('event_outcomes').select(reportColumns)
    .eq('event_id', eventId).abortSignal(signal).maybeSingle()
  if (error) throw error
  return data
}

export function CompletionManager({ event }) {
  const [opened, setOpened] = useState(false)
  // Retain the report draft when the host collapses and reopens the section.
  return <details onToggle={e => { if (e.currentTarget.open) setOpened(true) }}>
    <summary><Icon name="check" size={18}/> Attendance and event completion</summary>
    {opened && <HostRecords event={event}/>}
  </details>
}

function HostRecords({ event }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [feedbackTarget, setFeedbackTarget] = useState(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [limit, setLimit] = useState(25)
  const pending = useRef(false)
  const refresh = () => setRevision(n => n + 1)
  const editable = event.review_status === 'approved' && event.lifecycle_status === 'scheduled' &&
    Date.parse(event.ends_at) <= Date.now()

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    async function load() {
      setError('')
      setLoading(true)
      try {
        const [rows, report, drafts] = await Promise.all([
          registrationRows(supabase, event.id, { signal, includeAttendance: true }),
          readReport(event.id, signal),
          editable && uploadsEnabled ? listDrafts(event.id).catch(() => null) : []
        ])
        if (!signal.aborted) setData({ rows, report, drafts })
      } catch {
        if (!signal.aborted) {
          setError('Could not load attendance. Check your access and refresh records before continuing.')
          setData(null)
        }
      } finally {
        if (!signal.aborted) setLoading(false)
      }
    }
    load()
    return () => controller.abort()
  }, [event.id, event.lifecycle_status, editable, revision])

  async function mutate(name, args, success) {
    if (busy || loading || pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const { error } = await supabase.rpc(name, args)
      if (error) throw error
      setMessage(success)
      refresh()
      if (name === 'finalize_event_with_options') window.dispatchEvent(new Event('eclean-events-changed'))
      window.dispatchEvent(new Event('eclean-participation-changed'))
    } catch (error) {
      if (/photo|consent/i.test(error.message)) {
        setError('Check the private photos and sharing permission. Each slot can have one link or one private photo. Refresh records before retrying.')
      } else {
        setError('Could not confirm this change. Refresh records to check attendance, event status and your access before retrying.')
      }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }

  function save(e, row) {
    e.preventDefault()
    setFeedbackTarget(row.id)
    const form = new FormData(e.currentTarget)
    const status = form.get('status')
    const minutes = form.get('minutes')
    mutate('record_event_attendance', {
      p_registration: row.id, p_status: status,
      p_minutes: status === 'absent' ? 0 : minutes ? Number(minutes) : null
    }, 'Attendance saved.')
  }

  function finalize(e) {
    e.preventDefault()
    setFeedbackTarget('report')
    setMessage('')
    setError('')
    let args
    try {
      args = completionArgs(event.id, new FormData(e.currentTarget), data.drafts || [])
    } catch (error) {
      setError(error.message)
      return
    }
    const issue = args.p_issue_certificates
    const notice = issue ? 'Only confirmed attendees will receive certificates.' : 'No certificates will be issued.'
    if (window.confirm('Complete this event? Saved attendance, the report and any photos will be locked. ' + notice)) {
      mutate('finalize_event_with_options', args, issue ? 'Event completed. Certificates issued for confirmed attendance.' : 'Event completed without certificates.')
    }
  }

  function download() {
    const records = data.rows.filter(row => row.attendance).map(row => ({ registration_id: row.id, ...row.attendance }))
    const blob = new Blob(['\uFEFF', attendanceCsv(data.rows, records)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'eclean-attendance-' + event.id + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const rows = data?.rows.filter(row => row.status === 'registered') || []
  const missing = rows.filter(row => !row.attendance).length
  const max = Math.min(10080, Math.floor((Date.parse(event.ends_at) - Date.parse(event.starts_at)) / 60000))
  const disabled = busy || loading
  const feedback = <>
    {message && <p role="status" className="work-message">{message}</p>}
    {error && <p role="alert" className="work-message">{error}</p>}
  </>
  const visible = rows.slice(0, limit)
  const reportFeedback = feedbackTarget === 'report' && data && (data.report || editable)
  const rowFeedback = visible.some(row => row.id === feedbackTarget)
  return <>
    <div className="section-heading">
      <h4>Attendance</h4>
      <div className="work-actions">
        <button className="secondary-btn" disabled={disabled} onClick={refresh}>
          <Icon name="refresh" size={18}/>Refresh records
        </button>
        {data && <button className="secondary-btn" disabled={disabled} onClick={download}>
          <Icon name="download" size={18}/>Download attendance CSV
        </button>}
      </div>
    </div>
    {loading && <p role="status">Loading records…</p>}
    {!rowFeedback && !reportFeedback && feedback}
    {data && <>
      <p className="field-help">The export includes names and registration statuses, including withdrawals. Keep it private.</p>
      {!editable && !data.report && <p className="notice">{event.lifecycle_status === 'canceled'
        ? 'Canceled events cannot be completed.'
        : 'Attendance opens after an approved event ends.'}</p>}
      {rows.length
        ? <p role="status"><strong>{rows.length - missing} of {rows.length}</strong> registered volunteers recorded.</p>
        : <p className="empty">No registered volunteers.</p>}
      {visible.map(row => <div className="attendance-row" key={row.id}>
        <div className="section-heading">
          <strong>{row.volunteer_name}</strong>
          <Attendance record={row.attendance}/>
        </div>
        {editable && !data.report && <AttendanceForm key={row.attendance?.status + ':' + row.attendance?.service_minutes}
          row={row} busy={disabled} save={save} max={max}/>}
        {feedbackTarget === row.id && feedback}
      </div>)}
      {rows.length > limit && <button className="secondary-btn" onClick={() => setLimit(limit + 25)}>Show more volunteers</button>}
      {data.report ? <section className="host-section host-divider">
        <h4>Completed event report</h4>
        {reportFeedback && feedback}
        <p className="field-help">Completed <time dateTime={data.report.completed_at}>{displayManila(data.report.completed_at)}</time> · Philippine time</p>
        <p className="field-help">Host-reported results. Missing amounts are unknown.</p>
        <p className="event-instructions">{data.report.summary}</p>
        <PhotoLinks report={data.report}/>
      </section> : editable && <form className="work-form host-divider" onSubmit={finalize}>
        <h4>Finalize event</h4>
        <label>Outcome report
          <span className="field-help">Describe what happened. Keep the report and waste details within 2,000 characters. Omit personal details.</span>
          <textarea name="summary" minLength={10} maxLength={2000} required readOnly={busy}/>
        </label>
        <div className="form-two">
          <label>Waste amount source
            <select name="waste_basis" disabled={disabled}>
              <option value="">Not recorded</option><option>Measured</option><option>Estimated</option>
            </select>
          </label>
          <label>Waste amount and unit (optional)
            <input name="waste_amount" placeholder="e.g. 3 bags" maxLength={100} disabled={disabled}/>
          </label>
        </div>
        <label>Waste handover (optional)
          <input name="handover" placeholder="Where the material went and who received it" maxLength={300} disabled={disabled}/>
        </label>
        <Documentation eventId={event.id} drafts={data.drafts} busy={disabled} setBusy={setBusy} refresh={refresh}/>
        <label className="check-line"><input type="checkbox" name="certificates" disabled={busy}/>
          Issue participation certificates to volunteers marked present (optional).</label>
        <p className="notice" role="status">{missing > 0
          ? 'Save attendance for ' + missing + ' more ' + (missing === 1 ? 'volunteer' : 'volunteers') + ' before completing this event.'
          : 'Completing the event locks attendance, the report and any photos.'}</p>
        {reportFeedback && feedback}
        <button className="primary-btn" disabled={disabled || missing > 0 || data.drafts === null}>Complete event</button>
      </form>}
    </>}
  </>
}

function Attendance({ record }) {
  if (!record) return <p>Attendance not recorded yet.</p>
  return <p>Attendance: {record.status}{record.status === 'present' && ' · ' + serviceTime(record.service_minutes)}</p>
}

function AttendanceForm({ row, busy, save, max }) {
  const [status, setStatus] = useState(row.attendance?.status || 'present')
  return <form className="work-form" aria-label={'Attendance for ' + row.volunteer_name} onSubmit={e => save(e, row)}>
    <div className="form-two">
      <label>Attendance<select name="status" value={status} disabled={busy} onChange={e => setStatus(e.target.value)}>
        <option value="present">Present</option><option value="absent">Absent</option>
      </select></label>
      {status === 'present' && <label>Confirmed service minutes (optional)
        <input type="number" name="minutes" min="1" max={max} step="1" disabled={busy}
          defaultValue={row.attendance?.status === 'present' ? row.attendance.service_minutes ?? '' : ''}/>
        <small className="field-help">Enter up to {max} minutes or leave blank if unknown.</small>
      </label>}
    </div>
    <button className="primary-btn" disabled={busy}>Save attendance</button>
  </form>
}

export function VolunteerRecord({ registration, revision }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const completed = registration.events?.lifecycle_status === 'completed'
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setError(false)
    setData(null)
    Promise.all([
      supabase.from('event_registrations').select('attendance(status,service_minutes),certificates(id,issued_at)')
        .eq('id', registration.id).abortSignal(signal).single(),
      completed ? readReport(registration.event_id, signal) : null
    ]).then(([record, report]) => {
      if (record.error) throw record.error
      if (!signal.aborted) setData({ ...record.data, report })
    }).catch(() => { if (!signal.aborted) setError(true) })
    return () => controller.abort()
  }, [registration.id, registration.event_id, completed, revision])
  if (error) return <p role="alert">Could not load your participation record. Refresh activities and updates to retry.</p>
  if (!data) return <p role="status">Loading participation record…</p>
  return <>
    <div className="attendance-summary"><Icon name="person" size={18}/><Attendance record={data.attendance}/></div>
    {data.report && <details>
      <summary>Event outcomes</summary>
      <p className="field-help">Host-reported results. Missing amounts are unknown.</p>
        <p className="event-instructions">{data.report.summary}</p>
      <PhotoLinks report={data.report}/>
    </details>}
    {data.certificates && data.attendance?.status === 'present' && completed &&
      <Certificate registration={registration} certificate={data.certificates} minutes={data.attendance.service_minutes}/>}
  </>
}

function Certificate({ registration, certificate, minutes }) {
  function print(e) {
    const target = e.currentTarget.closest('.certificate-wrap')
    target.classList.add('certificate-print')
    try { window.print() } finally { target.classList.remove('certificate-print') }
  }
  return <div className="certificate-wrap">
    <div className="certificate-body">
      <p className="eyebrow"><Icon name="leaf" size={20}/>eClean · Participation record</p>
      <h4>Certificate of Participation</h4>
      <p>This confirms that</p><strong className="certificate-name">{registration.volunteer_name}</strong>
      <p>participated in {registration.events.title} on {displayManila(registration.events.starts_at)} (Philippine time).</p>
      {minutes != null && <p>Confirmed service: {serviceTime(minutes)}</p>}
      <p>Issued {displayManila(certificate.issued_at)} · Philippine time</p>
      <p className="certificate-id">Record ID: {certificate.id}</p>
      <small>Organizer-confirmed participation record. No formal accreditation is implied.</small>
    </div>
    <button className="secondary-btn" onClick={print}><Icon name="download" size={18}/>Print / Save certificate as PDF</button>
  </div>
}
