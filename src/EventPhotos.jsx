import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase.js'
import { safePhotoUrl } from './records.js'
import { evidenceBucket, evidenceTypes, photoPath, photoSlots, preparePhoto, validatePhoto } from './event-media.js'
import './event-photos.css'

export const uploadsEnabled = import.meta.env.VITE_ENABLE_PRIVATE_EVIDENCE === 'true'
const labels = { before: 'Before', after: 'After' }

export async function listDrafts(eventId) {
  const { data, error } = await supabase.storage.from(evidenceBucket).list(eventId, { limit: 10 })
  if (error) throw error
  return photoSlots.filter(slot => data.some(object => object.name === slot))
}

// Each view uses the current session. Never generate a shareable public or signed URL.
export function PrivatePhoto({ path, slot, bucket = evidenceBucket }) {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!open) return
    let active = true, objectUrl
    async function load() {
      try {
        const result = await supabase.storage.from(bucket).download(path)
        if (result.error) throw result.error
        const blob = await validatePhoto(result.data)
        if (active) {
          objectUrl = URL.createObjectURL(blob)
          setUrl(objectUrl)
        }
      } catch {
        if (active) setError(true)
      }
    }
    load()
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [bucket, path, open])
  return <div className="photo-view">
    <button type="button" className="secondary-btn" aria-expanded={open}
      onClick={() => { setOpen(!open); setUrl(''); setError(false) }}>
      {open ? 'Hide' : 'View'} {slot} photo
    </button>
    {open && (error
      ? <p role="alert">Photo unavailable. Close and reopen it to retry.</p>
      : url ? <img src={url} alt={slot === 'site' ? 'Suggested public site' : labels[slot] + ' the activity'} onError={() => setError(true)}/>
      : <p role="status">Loading photo…</p>)}
  </div>
}

export function PhotoLinks({ report }) {
  return photoSlots.map(slot => {
    const path = report[slot + '_photo_path']
    if (path && report.media_consent_confirmed && path === photoPath(report.event_id, slot)) {
      return <PrivatePhoto key={path} slot={slot} path={path}/>
    }
    const url = safePhotoUrl(report[slot + '_photo_url'])
    return url ? <p key={slot}><a className="secondary-btn" href={url} target="_blank" rel="noopener noreferrer">
      {labels[slot]} activity photo ↗
    </a></p> : null
  })
}

function DraftSlot({ slot, eventId, uploaded, consent, busy, change }) {
  const [link, setLink] = useState('')
  const [selected, setSelected] = useState(false)
  const input = useRef(null)
  const label = labels[slot] + ' photo'

  async function upload() {
    const file = input.current?.files?.[0]
    if (!file || !consent || link.trim()) return
    await change(async progress => {
      progress('Preparing ' + slot + ' photo…')
      const blob = await preparePhoto(file)
      progress('Uploading ' + slot + ' photo…')
      const result = await supabase.storage.from(evidenceBucket).upload(photoPath(eventId, slot), blob, {
        upsert: false, contentType: blob.type, cacheControl: '0'
      })
      if (result.error) throw new Error('Upload failed. Refresh photo records before retrying.')
    }, label + ' uploaded as a private draft.')
  }

  function remove() {
    if (!window.confirm('Remove the private ' + slot + ' photo? This cannot be undone.')) return
    change(async () => {
      const result = await supabase.storage.from(evidenceBucket).remove([photoPath(eventId, slot)])
      if (result.error || !result.data?.length) throw new Error('Could not remove this draft. Refresh photo records.')
    }, label + ' removed.')
  }

  if (uploaded) {
    const path = photoPath(eventId, slot)
    return <div className="photo-slot">
      <strong>{label} · Private draft</strong>
      <PrivatePhoto key={path} path={path} slot={slot}/>
      <button className="secondary-btn danger-btn" type="button" disabled={busy} onClick={remove}>Remove {slot} photo</button>
    </div>
  }
  return <div className="photo-slot">
    <label>{label} link (optional)
      <input name={slot} value={link} onChange={e => setLink(e.target.value)} type="url"
        disabled={selected || busy} maxLength={2000} placeholder="https://…"/>
    </label>
    {uploadsEnabled && !link.trim() && <>
      <label>Or upload a private {slot} photo
        <input ref={input} name={slot + '_file'} type="file" accept={evidenceTypes.join(',')}
          disabled={busy} onChange={e => setSelected(Boolean(e.target.files?.length))}/>
      </label>
      {selected && <>
        {!consent && <small>Confirm photo permission above to upload.</small>}
        <div className="work-actions">
          <button className="secondary-btn" type="button" disabled={busy || !consent} onClick={upload}>Upload {slot} photo</button>
          <button className="secondary-btn" type="button" disabled={busy}
            onClick={() => { input.current.value = ''; setSelected(false) }}>Clear selection</button>
        </div>
      </>}
    </>}
  </div>
}

export function Documentation({ eventId, drafts, busy, setBusy, refresh }) {
  const [consent, setConsent] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function change(operation, success) {
    if (busy) return
    setBusy(true)
    setMessage('Updating photo…')
    setError('')
    try {
      await operation(setMessage)
      setMessage(success)
    } catch (e) {
      setMessage('')
      setError(e.message + ' Check the saved draft before you try again.')
    } finally {
      refresh()
      setBusy(false)
    }
  }

  return <fieldset className="form-section">
    <legend>Photos (optional)</legend>
    <div className="form-fields">
      <p className="field-help">Use site photos without identifiable people, private details or sensitive location data. External links follow the other site's access rules.</p>
      {uploadsEnabled && <p className="field-help">Private uploads accept JPEG, PNG or WebP up to 5 MiB. We save a smaller JPEG copy without the original metadata. Hosts can view and remove drafts until completion.</p>}
      <label className="check-line"><input type="checkbox" name="consent" checked={consent} disabled={busy}
        onChange={e => setConsent(e.target.checked)}/>I have permission to share these photos with registered volunteers after completion.</label>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {drafts === null ? <p role="alert">Unable to check private photos. Refresh records to verify the draft photos before completing this event.</p>
        : photoSlots.map(slot => <DraftSlot key={slot + drafts.includes(slot)} slot={slot} eventId={eventId}
          uploaded={drafts.includes(slot)} consent={consent} busy={busy} change={change}/>)}
    </div>
  </fieldset>
}
