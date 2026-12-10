import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { categories } from './events.js'
import { ParticipantManager } from './Participation.jsx'
import { CompletionManager } from './Completion.jsx'
import { manilaInstant, displayManila } from './event-time.js'

const fields = [
  ['title','Event title',3,150],['description','Description',10,2000],
  ['location','Public meeting location',3,250],['supplies','Supplies provided / what to bring',3,1500],
  ['participant_instructions','Participant instructions',3,1500],['safety_plan','Public safety arrangements',10,1500],
  ['waste_handover_plan','Waste handover arrangements (or why not applicable)',3,1500]
]
const columns='id,organization_id,title,category,description,location,starts_at,ends_at,capacity,review_status,lifecycle_status'
export default function EventWorkspace({ organizations, memberships, user, admin }) {
  const [events,setEvents]=useState([])
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [revision,setRevision]=useState(0)
  const eligible=organizations.filter(o=>o.review_status==='approved' && (o.created_by===user.id || memberships.some(m=>m.organization_id===o.id && m.user_id===user.id && m.role==='organizer')))
  const ids=eligible.map(o=>o.id)
  useEffect(()=>{const refresh=()=>setRevision(n=>n+1);window.addEventListener('eclean-events-changed',refresh);return()=>window.removeEventListener('eclean-events-changed',refresh)},[])
  useEffect(()=>{
    let active=true
    async function load(){
      const result=await supabase.from('events').select(columns).order('starts_at')
      if(!active)return
      if(result.error)setError(result.error.message)
      else setEvents(result.data)
    }
    load()
    return()=>{active=false}
  },[revision,user.id])
  async function mutate(operation,success){
    setBusy(true);setError('');setMessage('')
    try{
      const result=await operation()
      if(result.error)throw result.error
      setMessage(success);setRevision(n=>n+1)
      window.dispatchEvent(new Event('eclean-events-changed'))
    }catch(err){setError(err.message||'Event request failed.')}
    finally{setBusy(false)}
  }
  function create(e){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    mutate(()=>{
      const starts_at=manilaInstant(String(form.get('start')))
      const ends_at=manilaInstant(String(form.get('end')))
      if(ends_at<=starts_at)throw new Error('End time must be after start time.')
      const values=Object.fromEntries(fields.map(([key])=>[key,String(form.get(key)).trim()]))
      return supabase.from('events').insert({...values,organization_id:form.get('org'),category:form.get('category'),starts_at,ends_at,capacity:Number(form.get('capacity')),permission_confirmed:form.has('permission')}).select('id').single()
    },'Event submitted for review.')
  }
  function reschedule(e,event){
    e.preventDefault()
    const form=new FormData(e.currentTarget)
    mutate(()=>supabase.from('events').update({starts_at:manilaInstant(String(form.get('start'))),ends_at:manilaInstant(String(form.get('end'))),review_status:'pending'}).eq('id',event.id).select('id').single(),'New schedule submitted for review.')
  }
  const own=events.filter(e=>ids.includes(e.organization_id))
  const pending=events.filter(e=>e.review_status==='pending' && e.lifecycle_status==='scheduled' && !ids.includes(e.organization_id))
  if(!eligible.length&&!admin)return null
  return <section aria-label="Event management">
    <h3 className="work-heading">Environmental event management</h3>
    {error&&<p className="work-message" role="alert">{error}</p>}{message&&<p className="work-message" role="status">{message}</p>}
    {eligible.length>0&&<article className="work-card">
      <h3>Submit a new event</h3><p>All submissions require administrator review. Enter public-facing details only; do not enter participant contacts or private information.</p>
      <form onSubmit={create} className="work-form">
        <label>Host organization<select name="org">{eligible.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
        <label>Activity type<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label>
        {fields.map(([key,label,min,max])=><label key={key}>{label}{key==='title'||key==='location'?<input name={key} minLength={min} maxLength={max} required/>:<textarea name={key} minLength={min} maxLength={max} required/>}</label>)}
        <label>Start (Philippine time)<input name="start" type="datetime-local" required/></label><label>End (Philippine time)<input name="end" type="datetime-local" required/></label>
        <label>Volunteer capacity<input name="capacity" type="number" min="1" max="10000" required/></label>
        <label className="check-line"><input type="checkbox" name="permission" required/> Organizer confirms necessary site permissions and responsibility for safety, supplies and waste handover.</label>
        <button className="primary-btn" disabled={busy}>Submit event</button>
      </form>
    </article>}
    {own.map(event=><article className="work-card" key={event.id}><h3>{event.title}</h3><p>{displayManila(event.starts_at)} – {displayManila(event.ends_at)}</p><p>{event.location} · {event.review_status} · {event.lifecycle_status}</p>
      {event.lifecycle_status==='scheduled'&&<><details><summary>Reschedule (requires review again)</summary><form className="work-form" onSubmit={e=>reschedule(e,event)}><label>New start (Philippine time)<input type="datetime-local" name="start" required/></label><label>New end (Philippine time)<input type="datetime-local" name="end" required/></label><button className="primary-btn" disabled={busy}>Submit new schedule</button></form></details>
        <button className="secondary-btn" disabled={busy} onClick={()=>{if(window.confirm('Cancel this event? This cannot be undone.'))mutate(()=>supabase.from('events').update({lifecycle_status:'canceled'}).eq('id',event.id).select('id').single(),'Event canceled.')}}>Cancel event</button></>}
      <ParticipantManager event={event} />
      <CompletionManager event={event} />
    </article>)}
    {admin&&<><h3 className="work-heading">Administrator · Event review</h3>{!pending.length&&<p>No pending events from other organizations.</p>}
      {pending.map(event=><ReviewCard key={event.id} event={event} busy={busy} review={status=>mutate(()=>supabase.from('events').update({review_status:status}).eq('id',event.id).eq('review_status','pending').select('id').single(),'Event review recorded.')}/>)}
    </>}
  </section>
}

function ReviewCard({event,busy,review}){
  const [details,setDetails]=useState(null)
  const [error,setError]=useState('')
  useEffect(()=>{
    let active=true
    supabase.from('events').select('supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan').eq('id',event.id).single().then(r=>{if(active){if(r.error)setError(r.error.message);else setDetails(r.data)}})
    return()=>{active=false}
  },[event.id,event.starts_at])
  return <article className="work-card"><h3>{event.title}</h3><p>{event.description}</p><p>{event.category} · {event.location} · {event.capacity} volunteers</p><p>{displayManila(event.starts_at)} – {displayManila(event.ends_at)}</p>
    {error&&<p role="alert">{error}</p>}
    {details&&<><p>Site permission confirmed: {details.permission_confirmed?'Yes':'No'}</p>{fields.slice(3).map(([key,label])=><p key={key}><strong>{label}: </strong>{details[key]}</p>)}<div className="work-actions"><button className="primary-btn" disabled={busy} onClick={()=>review('approved')}>Approve</button><button className="secondary-btn" disabled={busy} onClick={()=>review('rejected')}>Reject</button></div></>}
  </article>
}
