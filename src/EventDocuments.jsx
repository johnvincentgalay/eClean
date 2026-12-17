import { useState } from 'react'
import { supabase } from './supabase.js'
import { documentIssue, documentKinds, documentTypes } from './event-documents.js'
import Icon from './Icon.jsx'

export function DocumentFields({ files, onChange, attempted, busy }) {
  const empty = !Object.keys(files).length
  return <fieldset className="form-section" disabled={busy}>
    <legend>4. Hosting documents</legend>
    <div className="form-fields">
      <p id="document-help">Attach at least one document. Include site permission if required.
        Upload a PDF, JPEG or PNG up to 2 MiB per file.</p>
      <p className="field-help">Only event managers and reviewing admins can access these files.
        Remove personal details first. Files are not saved in your draft.</p>
      {Object.entries(documentKinds).map(([kind, label]) => {
        const file = files[kind]
        const issue = file ? documentIssue(file) : ''
        const name = 'document_' + kind
        return <div key={kind} className="document-field">
          <label htmlFor={name}>{label}</label>
          <div className="document-picker">
            <input type="file" name={name} id={name} accept={Object.keys(documentTypes).join(',')}
              aria-invalid={!!issue || (attempted && empty)}
              aria-describedby={issue ? name + '-error' : 'document-help'}
              onChange={e => onChange(kind, e.target.files[0])}/>
            {file && <span className="document-name" aria-hidden="true">{file.name}</span>}
            {file && <button type="button" className="secondary-btn danger-btn" aria-label={'Remove ' + label}
              onClick={e => {
                const picker = e.currentTarget.form.elements.namedItem(name)
                picker.value = ''
                onChange(kind, null)
                picker.focus()
              }}>Remove</button>}
          </div>
          {issue && <p id={name + '-error'} className="field-help event-field-error" role="alert">{issue}</p>}
        </div>
      })}
    </div>
  </fieldset>
}

export function EventDocuments({ event }) {
  const [loading, setLoading] = useState('')
  const [error, setError] = useState(false)
  if (!event.event_documents) return null
  async function download(doc) {
    setLoading(doc.kind)
    setError(false)
    try {
      const { data, error } = await supabase.rpc('download_event_document', { p_event: event.id, p_kind: doc.kind })
      if (error || !data) throw new Error()
      const bytes = Uint8Array.from(atob(data), char => char.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
      const link = document.createElement('a')
      link.download = 'eclean-' + event.id + '-' + doc.kind + '.' + documentTypes[doc.media_type].extension
      link.href = url
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError(true)
    } finally {
      setLoading('')
    }
  }

  return <section className="review-evidence">
    <h4><Icon name="file" size={18}/>Hosting documents</h4>
    <div className="document-list">
      {!event.event_documents.length && <p className="field-help">No documents were attached to this earlier submission.</p>}
      {event.event_documents.map(doc => <div key={doc.kind} className="section-heading">
        <div>
          <strong>{documentKinds[doc.kind]}</strong>
          <p className="field-help">{documentTypes[doc.media_type].extension.toUpperCase()} · {Math.ceil(doc.byte_count / 1024)} KiB</p>
        </div>
        <button type="button" className="secondary-btn" disabled={!!loading}
          aria-label={'Download ' + documentKinds[doc.kind]} onClick={() => download(doc)}>
          <Icon name="download" size={18}/>{loading === doc.kind ? 'Downloading…' : 'Download'}
        </button>
      </div>)}
      {error && <p className="work-message" role="alert">Download failed. Refresh to check your access and try again.</p>}
    </div>
  </section>
}
