import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { categories } from './events.js'
import { displayManila } from './event-time.js'
import { suggestionDescription } from './suggestion-evidence.js'
import SuggestionDetails from './SuggestionDetails.jsx'
import { locationUploads, markOwnSuggestions } from './feedback.js'
import LocationPhoto from './LocationPhoto.jsx'
import Icon from './Icon.jsx'

function SuggestionForm({ onSubmitted }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [photo, setPhoto] = useState('')

  async function suggest(e) {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const entries = new FormData(form)
    const location = entries.get('location').trim()
    setError('')
    setMessage('')
    let description
    try {
      if (location.length < 3) throw new Error('Enter at least three characters for the public location.')
      description = suggestionDescription(entries.get('description'), photo, entries.has('photo_consent'))
    } catch (err) {
      setError(err.message)
      return
    }
    setBusy(true)
    try {
      const { error } = await supabase.from('location_suggestions')
        .insert({ location, category: entries.get('category'), description })
        .select('id').single()
      if (error) throw error
      form.reset()
      setPhoto('')
      setMessage('Location suggestion submitted for review. An administrator must approve it before it appears in the community list.')
      onSubmitted()
    } catch {
      setError('Could not confirm submission. Refresh the list before trying again to avoid a duplicate.')
    } finally {
      setBusy(false)
    }
  }

  return <form className="work-card work-form" onSubmit={suggest}>
    <h3>Suggest a public location</h3>
    <p className="notice warning-note"><Icon name="shield" size={18}/> Stay away from hazardous waste and contact local authorities about danger. eClean cannot respond to emergencies.</p>
    <div className="form-two">
      <div>
        <label>Public location<input name="location" aria-describedby="location-help" minLength={3} maxLength={250} placeholder="Landmark or barangay" required/></label>
        <p className="field-help" id="location-help">Use an approximate public location. Omit private addresses.</p>
      </div>
      <label>Activity type<select name="category">{categories.map(c => <option key={c} value={c}>{c === categories[3] ? 'Other activity' : c}</option>)}</select></label>
    </div>
    <label>Why this location?<textarea name="description" minLength={10} maxLength={900} required placeholder="Describe what you noticed from a safe distance."/></label>
    {locationUploads && <p className="notice">For private review, submit the suggestion first, then attach a photo under your pending location. The external link below is public.</p>}
    <label>Location photo link (optional)
      <input name="photo" type="url" value={photo} onChange={e => setPhoto(e.target.value)} maxLength={500} placeholder="https://…" aria-describedby="photo-guidance"/>
    </label>
    <p id="photo-guidance" className="field-help">Use an HTTPS link to a photo you can share publicly. Exclude people, private details and location metadata. Anyone with an external link may see the photo.</p>
    {photo.trim() && <label key={photo} className="check-line">
      <input type="checkbox" name="photo_consent" required/>I have permission to share this photo.
    </label>}
    {error && <p role="alert" className="work-message">{error}</p>}
    {message && <p role="status" className="work-message">{message}</p>}
    <div className="work-actions">
      <button className="primary-btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit suggestion'}</button>
    </div>
  </form>
}

export default function LocationSuggestions({ user, admin }) {
  const [personal, setPersonal] = useState(false)
  const [rows, setRows] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState(0)
  const pageSize = 10
  const privateView = (!admin || locationUploads) && personal

  useEffect(() => {
    const controller = new AbortController()
    setRows(null)
    setError('')
    async function load() {
      const base = supabase.from('location_suggestions').select('id,location,category,description,review_status,created_at')
      // RLS limits non-public submissions to the author or an administrator.
      // submitted_by is deliberately absent from the API's readable columns.
      const query = privateView ? base.in('review_status', ['pending', 'rejected']) : base.eq('review_status', 'approved')
      const result = await query.order('created_at', { ascending: false }).order('id')
        .range(page * pageSize, (page + 1) * pageSize).abortSignal(controller.signal)
      if (result.error) throw result.error
      const items = locationUploads ? await markOwnSuggestions(result.data, controller.signal) : result.data
      if (!controller.signal.aborted) setRows(items)
    }
    load().catch(() => { if (!controller.signal.aborted) setError('Could not load locations. Refresh to try again.') })
    return () => controller.abort()
  }, [user.id, privateView, page, revision])

  function selectList(personal) {
    setPersonal(personal)
    setPage(0)
  }

  return <section id="location-suggestions" aria-label="Location suggestions">
    <div className="panel-heading">
      <h2>Location suggestions</h2>
      <p>Help organizers find public sites in Iligan City. Approved suggestions are ideas for future activities. They do not create events or guarantee cleanup.</p>
    </div>
    <SuggestionForm onSubmitted={() => { selectList(!admin || locationUploads); setRevision(n => n + 1) }}/>
    <h3 className="work-heading">Suggested locations</h3>
    <div className="workspace-nav" role="group" aria-label="Location lists">
      <button aria-pressed={!privateView} className={privateView ? 'secondary-btn' : 'primary-btn'} onClick={() => selectList(false)}>Approved locations</button>
      {admin && !locationUploads
        ? <a className="secondary-btn" href="#admin-workspace">Review submissions</a>
        : <button aria-pressed={privateView} className={privateView ? 'primary-btn' : 'secondary-btn'} onClick={() => selectList(true)}>{admin ? 'Pending and rejected suggestions' : 'My pending and rejected suggestions'}</button>}
      <button className="secondary-btn" onClick={() => setRevision(n => n + 1)} disabled={!rows && !error}><Icon name="refresh" size={18}/>Refresh</button>
    </div>
    {error && <p className="work-message" role="alert">{error}</p>}
    {!rows && !error && <p role="status">Loading suggestions…</p>}
    {rows?.length === 0 && <p className="empty" role="status">{privateView ? 'No pending or rejected suggestions.' : 'No approved locations on this page.'}</p>}
    {rows?.slice(0, pageSize).map(s => <article className="work-card" key={s.id}>
      <div className="section-heading"><h3>{s.location}</h3><span className={'status-tag review-' + s.review_status}>{s.review_status}</span></div>
      <p>{s.category} · Submitted {displayManila(s.created_at)}</p>
      <SuggestionDetails description={s.description}/>
      {locationUploads && s.own && <LocationPhoto item={s}/>}
    </article>)}
    {(page > 0 || rows?.length > pageSize) && <div className="work-actions">
      <button className="secondary-btn" disabled={!page} onClick={() => setPage(n => n - 1)}>Previous</button>
      <span>Page {page + 1}</span>
      <button className="secondary-btn" disabled={!rows || rows.length <= pageSize} onClick={() => setPage(n => n + 1)}>Next</button>
    </div>}
  </section>
}
