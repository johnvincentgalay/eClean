import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { categories } from './events.js'
import { readinessFor } from './event-readiness.js'
import { DocumentFields } from './EventDocuments.jsx'
import { documentIssue, documentKinds, documentsEnabled, encodeDocuments } from './event-documents.js'
import { clearEventDraft, eventFields, eventPayload, manilaInput, readEventDraft, saveEventDraft } from './host-event.js'
import Icon from './Icon.jsx'

const materials = {
  'Cleanup drive': ['Waste segregation and handover', 'Explain how ordinary litter will be sorted and who will accept it.'],
  'Tree planting': ['Seedlings, tools and site care', 'Describe planting supervision, aftercare and what happens to any packaging.'],
  'Recycling campaign': ['Sorting and recycling partner', 'List accepted materials and where you will take them.'],
  'Other environmental activity': ['Materials and site care', 'Describe any waste arrangements or explain why no collection is needed.']
}

const information = eventFields.slice(0, 3)
const arrangements = eventFields.slice(3, -2)
const safety = eventFields.slice(-2)
const permission = {
  name: 'permission',
  label: 'I obtained the required site or barangay permission, or confirmed no additional permission is needed.'
}

export default function EventForm({ userId, eligible, onCreated }) {
  const [draft, setDraft] = useState(() => readEventDraft(userId))
  const [saved, setSaved] = useState(() => Object.keys(draft).length > 0)
  // Keep confirmations out of the draft, even for a copied submission.
  const [confirmed, setConfirmed] = useState({})
  const [files, setFiles] = useState({})
  const [pickerVersion, setPickerVersion] = useState(0)
  const [touched, setTouched] = useState({})
  const [attempted, setAttempted] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const dirty = Object.keys(draft).length > 0
  const hasFiles = Object.keys(files).length > 0
  const category = draft.category || categories[0]
  const host = draft.host_type || 'individual'
  // A previously selected organization may no longer be available. Never
  // let the browser silently select another host from the remaining options.
  const organization = eligible.find(org => org.id === draft.org)
  const [materialsLabel, materialsHint] = materials[category] || materials['Other environmental activity']
  const checks = [...readinessFor(category), permission]
  const now = manilaInput(Date.now())

  useEffect(() => {
    if (!dirty || saved) return
    const warn = event => { event.preventDefault(); event.returnValue = true }
    function warnOnLink(event) {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      const link = event.target.closest('a[href^="#"]')
      if (link && link.hash !== window.location.hash &&
        !window.confirm('Your event draft could not be saved. Leave this form and lose your changes?')) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', warnOnLink)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', warnOnLink)
    }
  }, [dirty, saved])

  // Use the same text limits for progress and field feedback. eventPayload
  // still checks the submitted form, including the complete Manila schedule.
  const issues = {}
  if (host === 'organization' && !organization) {
    issues.org = eligible.length ? 'Choose an approved organization you manage.' : 'Choose yourself as the event host.'
  }
  for (const [name, , min, max] of eventFields) {
    const length = draft[name]?.trim().length || 0
    if (length < min || length > max) issues[name] = 'Enter ' + min + '–' + max + ' characters.'
  }
  if (!draft.start || draft.start <= now) issues.start = 'Choose a future start time in the Philippines.'
  if (!draft.end || draft.end <= draft.start) issues.end = 'Choose an end time after the start.'
  const capacity = Number(draft.capacity)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) issues.capacity = 'Enter a whole number from 1 to 10,000.'
  if (documentsEnabled) {
    if (!hasFiles) issues.document_proposal = 'Attach at least one hosting document.'
    for (const [kind, file] of Object.entries(files)) {
      const issue = documentIssue(file)
      if (issue) issues['document_' + kind] = issue
    }
  }
  const outstanding = checks.filter(check => !confirmed[check.name])
  const unfinished = new Set([...Object.keys(issues), ...outstanding.map(check => check.name)])
  const sections = [
    ['Event details', ['host_type', 'category', 'org', ...information.map(([name]) => name), 'start', 'end', 'capacity']],
    ['Participants', arrangements.map(([name]) => name)],
    ['Safety', [...safety.map(([name]) => name), ...checks.map(check => check.name)]]
  ]
  if (documentsEnabled) sections.push(['Documents', Object.keys(documentKinds).map(kind => 'document_' + kind)])

  function changeFile(kind, file) {
    const next = { ...files }
    if (file) next[kind] = file
    else delete next[kind]
    setFiles(next)
    setError('')
  }

  function change(e) {
    const { name, value } = e.target
    if (name === 'category') setConfirmed({})
    if ((name === 'host_type' || name === 'org') && hasFiles) {
      // Prevent sending the previous host's documents to another organization.
      if (!window.confirm('Changing hosts will remove the selected files. Continue?')) return
      setFiles({})
      setPickerVersion(n => n + 1)
    }
    const next = { ...draft, [name]: value }
    setDraft(next)
    setSaved(saveEventDraft(userId, next))
    setError('')
  }

  function fieldError(name) {
    return (attempted || touched[name]) && issues[name]
  }

  function input(name, value = draft[name] ?? '', hint) {
    const invalid = fieldError(name)
    return {
      name, required: true, value, onChange: change,
      onBlur: () => setTouched(previous => ({ ...previous, [name]: true })),
      'aria-invalid': invalid ? true : undefined,
      'aria-describedby': [invalid && name + '-error', hint].filter(Boolean).join(' ') || undefined
    }
  }

  function feedback(name, hint) {
    const message = fieldError(name)
    return <>
      {message && <p className="field-help event-field-error" role={attempted ? undefined : 'alert'} id={name + '-error'}>{message}</p>}
      {hint && <p id={name + '-hint'} className="field-help">{hint}</p>}
    </>
  }

  function textField([name, label, min, max, hint]) {
    if (name === 'waste_handover_plan') {
      label = materialsLabel
      hint = materialsHint
    }
    const props = { ...input(name, draft[name], hint ? name + '-hint' : undefined), minLength: min, maxLength: max }
    return <div key={name}>
      <label>{label}{name === 'title' || name === 'location' ? <input {...props}/> : <textarea {...props}/>}</label>
      {feedback(name, hint)}
    </div>
  }

  function discard(event) {
    if (!window.confirm('Discard this draft, selected files and all confirmations?')) return
    clearEventDraft(userId)
    setDraft({})
    setFiles({})
    setPickerVersion(n => n + 1)
    setConfirmed({})
    setTouched({})
    setAttempted(false)
    setError('')
    setSaved(false)
    event.currentTarget.form.elements.host_type.focus()
  }

  async function submit(e) {
    e.preventDefault()
    if (sending.current) return
    const form = new FormData(e.currentTarget)
    let values
    try {
      values = eventPayload(form, eligible)
    } catch (err) {
      setAttempted(true)
      setError(err.message)
      const invalid = Array.from(e.currentTarget.elements).find(field => issues[field.name])
      invalid?.focus()
      return
    }
    sending.current = true
    setBusy(true)
    setError('')
    try {
      let documents
      if (documentsEnabled) {
        try {
          documents = await encodeDocuments(files)
        } catch (err) {
          setAttempted(true)
          setError(err instanceof DOMException ? 'Could not read a file. Select it again.' : err.message)
          return
        }
      }
      // On 09 avoid INSERT RETURNING for organization hosts. On 13 save
      // the whole submission atomically and never silently drop attachments.
      const { error } = documentsEnabled
        ? await supabase.rpc('submit_event_with_documents', { p_event: values, p_documents: documents })
        : await supabase.from('events').insert(values)
      if (error) throw error
      clearEventDraft(userId)
      onCreated()
    } catch (err) {
      setError(err.code === 'PGRST202' ? 'Document submission is unavailable. Your files have not been submitted.'
        : err.code === '42501'
        ? 'Check your sign-in, organization access and future start time, then try again.'
        : 'We could not confirm submission. Check My events before trying again to avoid sending a duplicate.')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return <article className="work-card event-create-card">
    <h3>Submission checklist</h3>
    <p>Complete each section. Event details will be public after admin confirmation.{documentsEnabled && ' Hosting documents stay private.'}</p>
    <form onSubmit={submit} onInvalid={() => setAttempted(true)} className="work-form event-create-form">
      <div className="event-progress" role="group" aria-label="Jump to a section or its first unfinished field">
        {sections.map(([title, names], index) => {
          const remaining = names.filter(name => unfinished.has(name))
          const target = remaining[0] || names[0]
          return <button key={title} className="secondary-btn" type="button" disabled={busy}
            onClick={e => e.currentTarget.form.elements.namedItem(target).focus()}>
            <span>{index + 1}. {title}</span>
            {remaining.length ? <span className="field-help">{remaining.length} left</span>
              : <span><Icon name="check" size={18}/> Complete</span>}
          </button>
        })}
      </div>
      <div className="section-heading">
        {dirty && !saved
          ? <p className="work-message" role="alert">Draft storage is unavailable. Leaving this form will lose your changes.</p>
          : <p className="field-help" role="status">
            <strong>{dirty ? 'Draft saved in this tab.' : 'This tab saves your draft as you type.'}</strong>{' '}
            Reconfirm safety and permission if you leave or change activity type.
          </p>}
        {(dirty || hasFiles) && <button type="button" className="secondary-btn danger-btn" disabled={busy} onClick={discard}>Discard draft</button>}
      </div>
      <fieldset className="form-section" disabled={busy}>
        <legend>1. Event information</legend>
        <div className="form-fields">
          <div className="form-two">
            <label>Event host<select {...input('host_type', host, !eligible.length ? 'host-hint' : undefined)}>
              <option value="individual">Myself (individual)</option>
              {(eligible.length > 0 || host === 'organization') && <option value="organization">Organization</option>}
            </select></label>
            <label>Activity type<select {...input('category', category)}>{categories.map(c => <option value={c} key={c}>{c === categories[3] ? 'Other activity' : c}</option>)}</select></label>
          </div>
          {host === 'organization' && <div>
            <label>Host organization<select {...input('org', organization?.id ?? '')}>
              <option value="" disabled>Choose an organization</option>
              {eligible.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
            </select></label>
            {organization && <p className="field-help">Hosting for <strong>{organization.name}</strong></p>}
            {feedback('org')}
          </div>}
          {!eligible.length && <p id="host-hint" className="field-help">To host for an approved organization, you must be its owner or an organizer.</p>}
          {information.map(textField)}
          <div className="form-two">
            <div>
              <label>Start (Philippine time)<input {...input('start')} type="datetime-local" min={now}/></label>
              {feedback('start')}
            </div>
            <div>
              <label>End (Philippine time)<input {...input('end')} type="datetime-local" min={draft.start}/></label>
              {feedback('end')}
            </div>
          </div>
          <div>
            <label>Volunteer capacity<input {...input('capacity', draft.capacity, 'capacity-hint')} type="number" inputMode="numeric" min="1" max="10000"/></label>
            {feedback('capacity', 'Enter 1–10,000 online places. Exclude any places reserved for offline registration.')}
          </div>
        </div>
      </fieldset>
      <fieldset className="form-section" disabled={busy}>
        <legend>2. Participant arrangements</legend>
        <div className="form-fields">
          {arrangements.map(textField)}
        </div>
      </fieldset>
      <fieldset className="form-section" disabled={busy}>
        <legend>3. Safety and site care</legend>
        <div className="form-fields">
          {safety.map(textField)}
          <div className="readiness-panel" key={category}>
            <h4><Icon name="shield" size={20}/> Confirm your arrangements</h4>
            <p>Volunteers and reviewers will see these commitments. Never send anyone into an unsafe area.</p>
            <p id="confirmations" className={attempted && outstanding.length ? 'event-field-error' : 'field-help'} role="status">
              {checks.length - outstanding.length} of {checks.length} confirmed. All confirmations are required.
            </p>
            {checks.map(({name, label}) => <label className="check-line" key={name}>
              <input type="checkbox" name={name} required autoComplete="off" checked={!!confirmed[name]}
                aria-invalid={attempted && !confirmed[name] || undefined}
                aria-describedby={attempted && !confirmed[name] ? 'confirmations' : undefined}
                onChange={e => {
                  setConfirmed({ ...confirmed, [name]: e.target.checked })
                  setError('')
                }}/>{label}
            </label>)}
          </div>
        </div>
      </fieldset>
      {documentsEnabled && <DocumentFields key={pickerVersion} files={files} onChange={changeFile} attempted={attempted} busy={busy}/>}
      {attempted && !error && unfinished.size > 0 &&
        <p className="work-message" role="alert">Complete the remaining fields and confirmations before submitting.</p>}
      {error && <p className="work-message" role="alert">{error}</p>}
      {busy && <p className="work-message" role="status">Submitting your event for review…</p>}
      <div className="form-submit">
        <p className="field-help">Approval to publish does not grant a permit or certify site safety.</p>
        <button className="primary-btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit event for review'}</button>
      </div>
    </form>
  </article>
}
