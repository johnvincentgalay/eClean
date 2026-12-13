import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { categories } from './events.js'
import { ParticipantManager } from './Participation.jsx'
import { CompletionManager } from './Completion.jsx'
import { Metrics } from './Dashboards.jsx'
import { manilaInstant, displayManila } from './event-time.js'
import { buildEventReadiness, readinessChecks } from './event-readiness.js'
import { participantFields, participantInstructions } from './participant-arrangements.js'

const fields = [
  ['title','Event title',3,150],['description','Description',10,2000],
  ['location','Public meeting location',3,250],['supplies','Supplies provided / what to bring',3,1500],
  ['participant_instructions','Participant instructions',3,450],['safety_plan','Public safety arrangements',10,800],
  ['waste_handover_plan','Waste handover arrangements (or why not applicable)',3,1200]
]
const columns='id,organization_id,creator_id,title,category,description,location,starts_at,ends_at,capacity,review_status,lifecycle_status'
export default function EventWorkspace({ organizations, memberships, user }) {
  const [events,setEvents]=useState([])
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [revision,setRevision]=useState(0)
  const [hostType,setHostType]=useState('individual')
  const [view,setView]=useState('list')
  const [loaded,setLoaded]=useState(false)
  const eligible=organizations.filter(o=>o.review_status==='approved' && (o.created_by===user.id || memberships.some(m=>m.organization_id===o.id && m.user_id===user.id && m.role==='organizer')))
  const ids=eligible.map(o=>o.id)
  useEffect(()=>{const refresh=()=>setRevision(n=>n+1);window.addEventListener('eclean-events-changed',refresh);return()=>window.removeEventListener('eclean-events-changed',refresh)},[])
  useEffect(()=>{
    let active=true
    async function load(){
      const result=await supabase.from('events').select(columns).order('starts_at')
      if(!active)return
      if(result.error)setError(result.error.message)
      else {setEvents(result.data);setLoaded(true)}
    }
    load()
    return()=>{active=false}
  },[revision,user.id])
  async function mutate(operation,success,onSuccess){
    setBusy(true);setError('');setMessage('')
    try{
      const result=await operation()
      if(result.error)throw result.error
      onSuccess?.();setMessage(success);setRevision(n=>n+1)
      window.dispatchEvent(new Event('eclean-events-changed'))
    }catch(err){setError(err.message||'Event request failed.')}
    finally{setBusy(false)}
  }
  function create(e){
    e.preventDefault()
    const element=e.currentTarget
    const form=new FormData(element)
    mutate(()=>{
      const starts_at=manilaInstant(String(form.get('start')))
      const ends_at=manilaInstant(String(form.get('end')))
      if(ends_at<=starts_at)throw new Error('End time must be after start time.')
      const selectedHost=String(form.get('host_type')||'individual')
      const organizationId=selectedHost==='organization'?String(form.get('org')||''):null
      if(!['individual','organization'].includes(selectedHost))throw new Error('Choose an event host.')
      if(selectedHost==='organization'&&!ids.includes(organizationId))throw new Error('Choose an approved organization that you manage.')
      const values=Object.fromEntries(fields.map(([key])=>[key,String(form.get(key)).trim()]))
      values.participant_instructions=participantInstructions(form,values.participant_instructions)
      const readiness=buildEventReadiness({
        permissionConfirmed:form.has('permission'),
        checks:Object.fromEntries(readinessChecks.map(check=>[check.name,form.has(check.name)])),
        safetyPlan:values.safety_plan,
        wasteHandoverPlan:values.waste_handover_plan
      })
      return supabase.from('events').insert({...values,...readiness,organization_id:organizationId,category:form.get('category'),starts_at,ends_at,capacity:Number(form.get('capacity'))}).select('id').single()
    },'Event submitted for review.',()=>{element.reset();setHostType('individual');setView('list')})
  }
  function reschedule(e,event){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    mutate(()=>supabase.from('events').update({starts_at:manilaInstant(String(form.get('start'))),ends_at:manilaInstant(String(form.get('end'))),review_status:'pending'}).eq('id',event.id).select('id').single(),'New schedule submitted for review.')
  }
  const own=events.filter(e=>e.organization_id===null?e.creator_id===user.id:ids.includes(e.organization_id))
  return <section id="event-workspace" aria-label="Event management">
    <div className="panel-heading"><p className="eyebrow">HOST WORKSPACE</p><h2>Manage environmental events</h2><p>Plan activities, review their status and manage participants.</p></div><div className="section-switch" aria-label="Event workspace view"><button type="button" aria-pressed={view==='list'} onClick={()=>setView('list')}>My events</button><button type="button" aria-pressed={view==='create'} onClick={()=>setView('create')}>Create an event</button></div>
    {error&&<p className="work-message" role="alert">{error}</p>}{message&&<p className="work-message" role="status">{message}</p>}
    <div hidden={view!=='list'}>
    {eligible.map(org=><article className="work-card" key={org.id}><h3>{org.name} · Activity overview</h3><Metrics scope="organization" orgId={org.id} revision={revision}/></article>)}
    </div>
    <article className="work-card event-create-card" hidden={view!=='create'}>
      <h3>Submit a new event</h3><p>All submissions require administrator review. You can host an activity as an individual or through an approved organization. Enter public-facing details only; do not enter participant contacts or private information.</p>
      {!eligible.length&&<p className="notice">You can create an individual event now. To host under an organization, first register it and wait for administrator approval.</p>}
      <form onSubmit={create} className="work-form event-create-form">
        <fieldset className="form-section"><legend>1. Event information</legend><div className="form-fields">
        <label>Event host<select name="host_type" value={hostType} onChange={e=>setHostType(e.target.value)}><option value="individual">Myself (individual)</option>{eligible.length>0&&<option value="organization">An organization I manage</option>}</select></label>
        {hostType==='organization'&&<label>Host organization<select name="org" required defaultValue=""><option value="" disabled>Choose an organization</option>{eligible.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>}
        <label>Activity type<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        {fields.slice(0,3).map(([key,label,min,max])=><label key={key}>{label}{key==='title'||key==='location'?<input name={key} minLength={min} maxLength={max} required/>:<textarea name={key} minLength={min} maxLength={max} required/>}</label>)}
        <div className="form-two"><label>Start (Philippine time)<input name="start" type="datetime-local" required/></label><label>End (Philippine time)<input name="end" type="datetime-local" required/></label></div>
        <label>Volunteer capacity<input name="capacity" type="number" min="1" max="10000" required/></label>
        </div></fieldset>
        <fieldset className="form-section"><legend>2. Participant arrangements</legend><div className="form-fields"><p className="field-help">Provide practical details for volunteers. Offline registration is coordinated directly with the organizer.</p>
        {fields.slice(3,5).map(([key,label,min,max])=><label key={key}>{label}<textarea name={key} minLength={min} maxLength={max} required/></label>)}
        {participantFields.map(([key,label,min,max,hint])=><label key={key}>{label}<textarea name={key} minLength={min} maxLength={max} placeholder={hint} required/></label>)}</div></fieldset>
        <fieldset className="form-section"><legend>3. Safety and waste management</legend><div className="form-fields">{fields.slice(5).map(([key,label,min,max])=><label key={key}>{label}<textarea name={key} minLength={min} maxLength={max} required/></label>)}
        <div className="readiness-panel">
          <strong>Safety and waste-readiness checklist</strong>
          <p>These confirmations are saved with the event submission and shown to the administrator and volunteers. Never ask untrained volunteers to enter unsafe areas or handle hazardous waste.</p>
          {readinessChecks.map(check=><label className="check-line" key={check.name}><input type="checkbox" name={check.name} required/>{check.label}</label>)}
        </div>
        <label className="check-line"><input type="checkbox" name="permission" required/> I have obtained any site-owner or barangay permission required, or confirmed that no additional permission is required.</label>
        </div></fieldset>
        <div className="form-submit"><p className="field-help">Your activity will be published only after administrator approval.</p><button className="primary-btn" disabled={busy}>{busy?'Submitting…':'Submit event for review'}</button></div>
      </form>
    </article>
    <div hidden={view!=='list'}><div className="section-heading"><h3>My submitted events</h3><span className="count">{own.length} events</span></div>
    {!loaded?<p role="status">{error?'Unable to load events.':'Loading events…'}</p>:!own.length&&<div className="empty directory-empty"><strong>No events yet</strong><p>Create your first environmental activity to get started.</p><button className="primary-btn" onClick={()=>{setView('create');requestAnimationFrame(()=>document.querySelector('.event-create-card input')?.focus())}}>Create an event</button></div>}
    {own.map(event=><article className="work-card" key={event.id}><div className="section-heading"><h3>{event.title}</h3><span className={"status-tag review-"+event.review_status}>{event.review_status}</span></div><p>{event.organization_id?'Organization-hosted event':'Individually hosted event'} · {displayManila(event.starts_at)} – {displayManila(event.ends_at)}</p><p>{event.location} · {event.lifecycle_status}</p>
      {event.lifecycle_status==='scheduled'&&<><details><summary>Reschedule (requires review again)</summary><form className="work-form" onSubmit={e=>reschedule(e,event)}><label>New start (Philippine time)<input type="datetime-local" name="start" required/></label><label>New end (Philippine time)<input type="datetime-local" name="end" required/></label><button className="primary-btn" disabled={busy}>Submit new schedule</button></form></details>
        <button className="secondary-btn danger-btn" disabled={busy} onClick={()=>{if(window.confirm('Cancel this event? This cannot be undone.'))mutate(()=>supabase.from('events').update({lifecycle_status:'canceled'}).eq('id',event.id).select('id').single(),'Event canceled.')}}>Cancel event</button></>}
      <ParticipantManager event={event} />
      <CompletionManager event={event} />
    </article>)}
    </div>
  </section>
}

