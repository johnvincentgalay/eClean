import { useEffect, useState, useRef } from 'react'
import { supabase } from './supabase.js'
import { evidenceTypes, preparePhoto } from './event-media.js'
import { PrivatePhoto } from './EventPhotos.jsx'

const bucket = 'eclean-location-evidence'

// A suggestion must exist before an upload. Never place object paths in the
// public description or in a link. Removing a photo never deletes the suggestion.
export default function LocationPhoto({ item, reviewer = false }) {
  const [attached, setAttached] = useState(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  const input = useRef(null)
  const path = item.id + '/site'
  useEffect(() => {
    let current = true
    setAttached(null)
    supabase.storage.from(bucket).list(item.id, { limit: 2 }).then(({data, error}) => {
      if (!current) return
      if (error) setError('Could not check the private photo. Retry before uploading.')
      else setAttached(data.some(object => object.name === 'site'))
    })
    return () => { current = false }
  }, [item.id, version])

  async function change(e) {
    e.preventDefault()
    if (busy || reviewer || attached === null) return
    if (attached && !window.confirm('Remove the private site photo? This cannot be undone.')) return
    setError('')
    try {
      const store = supabase.storage.from(bucket)
      if (attached) {
        setBusy('Removing photo…')
        const { data, error } = await store.remove([path])
        if (error || !data?.length) throw Error('Removal failed. Check the saved photo and your access.')
      } else {
        setBusy('Preparing photo…')
        const file = await preparePhoto(input.current.files[0])
        setBusy('Uploading private photo…')
        const { error } = await store.upload(path, file, { contentType:file.type, upsert:false, cacheControl:'0' })
        if (error) throw Error('The upload could not be confirmed. Check the saved photo and review status before retrying.')
      }
      setVersion(v => v + 1)
    } catch (err) {
      setError(err.message)
    } finally { setBusy('') }
  }

  return <section className="photo-slot" aria-label="Private site photo">
    <strong>Private site photo</strong>
    {busy && <p role="status">{busy}</p>}
    {error && <p role="alert">{error} <button type="button" className="secondary-btn" onClick={() => {
      setError('')
      setVersion(n => n + 1)
    }}>Check saved photo</button></p>}
    {attached === null && !error && <p role="status">Checking for a photo…</p>}
    {attached && <PrivatePhoto bucket={bucket} path={path} slot="site"/>}
    {attached === false && (reviewer || item.review_status !== 'pending') && <p>No private photo attached.</p>}
    {!reviewer && attached !== null && (attached || item.review_status === 'pending') &&
      <form className="work-form" onSubmit={change}>
        {!attached && <>
          <p>Only you and reviewing administrators can view this image while pending. It stays private after approval. Avoid people, addresses and identifying details.</p>
          <label>Site photo · JPEG, PNG or WebP, up to 5 MiB
            <input type="file" ref={input} accept={evidenceTypes.join(',')} required disabled={!!busy}/>
          </label>
          <label className="check-line"><input type="checkbox" required disabled={!!busy}/>I have permission to share this photo for review.</label>
        </>}
        <button className={attached ? 'danger-btn' : 'secondary-btn'} disabled={!!busy}>{attached ? 'Remove site photo' : 'Upload site photo'}</button>
      </form>}
  </section>
}
