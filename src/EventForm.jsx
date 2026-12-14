import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { categories } from './events.js'
import { readinessFor } from './event-readiness.js'
import { clearEventDraft, eventFields, eventPayload, manilaInput, readEventDraft, saveEventDraft } from './host-event.js'

const materials = {
  'Cleanup drive': ['Waste segregation and handover', 'Explain how ordinary litter will be sorted and who will accept it.'],
  'Tree planting': ['Seedlings, tools and site care', 'Describe planting supervision, aftercare and what happens to any packaging.'],
  'Recycling campaign': ['Sorting and recycling partner', 'List accepted materials and where you will take them.'],
  'Other environmental activity': ['Materials and site care', 'Describe any waste arrangements or explain why no collection is needed.']
}

export default function EventForm({ userId, eligible, onCreated }) {
  const [draft, setDraft] = useState(() => readEventDraft(userId))
  const [saved, setSaved] = useState(() => Object.keys(draft).length > 0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const dirty = Object.keys(draft).length > 0
  const category = draft.category || categories[0]
  const host = draft.host_type || 'individual'
  const [materialsLabel, materialsHint] = materials[category] || materials['Other environmental activity']

  useEffect(() => {
    if (!dirty || saved) return
    const warn = event => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, saved])

  function change(e) {
    const { name, value } = e.target
    const next = { ...draft, [name]: value }
    setDraft(next)
    setSaved(saveEventDraft(userId, next))
    setError('')
  }

  function input(name, fallback = '') {
    return { name, value: draft[name] ?? fallback, onChange: change }
  }

  function textField([name, label, min, max, hint]) {
    if (name === 'waste_handover_plan') {
      label = materialsLabel
      hint = materialsHint
    }
    const props = { ...input(name), minLength: min, maxLength: max, required: true, 'aria-describedby': hint ? name + '-hint' : undefined }
    return <div key={name}>
      <label>{label}{name === 'title' || name === 'location' ? <input {...props}/> : <textarea {...props}/>}</label>
      {hint && <p id={name + '-hint'} className="field-help">{hint}</p>}
    </div>
  }

  function discard(event) {
    if (!window.confirm('Discard the event draft saved in this tab?')) return
    clearEventDraft(userId)
    setDraft({})
    setError('')
    setSaved(false)
    event.currentTarget.form.reset()
  }

  async function submit(e) {
    e.preventDefault()
    if (sending.current) return
    const form = new FormData(e.currentTarget)
    let values
    try {
      values = eventPayload(form, eligible)
    } catch (err) {
      setError(err.message)
      return
    }
    sending.current = true
    setBusy(true)
    setError('')
    try {
      // On migration 09 the organization read policy cannot see a new
      // event within INSERT RETURNING. Fetch the list after commit instead.
      const { error } = await supabase.from('events').insert(values)
      if (error) throw error
      clearEventDraft(userId)
      onCreated()
    } catch (err) {
      setError(err.code === '42501'
        ? 'Check your sign-in, organization access and future start time, then try again.'
        : 'We could not confirm submission. Check My events before trying again to avoid sending a duplicate.')
    } finally {
      sending.current = false
      setBusy(false)
    }
  }

  return <article className="work-card event-create-card">
    <h3>Submit a new event</h3>
    <p>An administrator will review your event before publication. Use only details you can share publicly.</p>
    <form onSubmit={submit} className="work-form event-create-form">
      <div className="section-heading">
        <p className="field-help" role="status">{!dirty ? 'This tab saves your draft as you type. All fields are required.'
          : saved ? 'Draft saved in this tab. Confirm safety and permission again after leaving this form.'
          : 'Draft storage is unavailable. Keep this form open until you submit.'}</p>
        {dirty && <button type="button" className="secondary-btn" disabled={busy} onClick={discard}>Discard draft</button>}
      </div>
      <fieldset className="form-section" disabled={busy}>
        <legend>1. Event information</legend>
        <div className="form-fields">
          <div className="form-two">
            <label>Event host<select {...input('host_type', 'individual')}>
              <option value="individual">Myself (individual)</option>
              {(eligible.length > 0 || host === 'organization') && <option value="organization">An organization I manage</option>}
            </select></label>
            <label>Activity type<select {...input('category', categories[0])}>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
          </div>
          {host === 'organization' && <label>Host organization<select {...input('org')} required>
            <option value="" disabled>Choose an organization</option>
            {eligible.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select></label>}
          {!eligible.length && <p className="field-help">You can host individually. Organization hosting requires approval and an owner or organizer role.</p>}
          {eventFields.slice(0, 3).map(textField)}
          <div className="form-two">
            <label>Start (Philippine time)<input {...input('start')} type="datetime-local" min={manilaInput(Date.now())} required/></label>
            <label>End (Philippine time)<input {...input('end')} type="datetime-local" min={draft.start} required/></label>
          </div>
          <label>Volunteer capacity<input {...input('capacity')} type="number" inputMode="numeric" min="1" max="10000" required/></label>
          <p className="field-help">Online places fill automatically. Set aside any offline places before choosing this number.</p>
        </div>
      </fieldset>
      <fieldset className="form-section" disabled={busy}>
        <legend>2. Participant arrangements</legend>
        <div className="form-fields">
          {eventFields.slice(3, -2).map(textField)}
        </div>
      </fieldset>
      <fieldset className="form-section" disabled={busy}>
        <legend>3. Safety and site care</legend>
        <div className="form-fields">
          {eventFields.slice(-2).map(textField)}
          <div className="readiness-panel" key={category}>
            <strong>Confirm your arrangements</strong>
            <p>Volunteers and reviewers will see these commitments. Never send anyone into an unsafe area.</p>
            {readinessFor(category).map(check => <label className="check-line" key={check.name}>
              <input type="checkbox" name={check.name} required/>{check.label}
            </label>)}
            <label className="check-line"><input type="checkbox" name="permission" required/>
              I obtained the required site or barangay permission, or confirmed no additional permission is needed.
            </label>
          </div>
        </div>
      </fieldset>
      {error && <p className="work-message" role="alert">{error}</p>}
      <div className="form-submit">
        <p className="field-help">Approval to publish does not grant a permit or certify site safety.</p>
        <button className="primary-btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit event for review'}</button>
      </div>
    </form>
  </article>
}
