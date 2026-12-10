import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { categories } from './events.js'
import { VolunteerRecord } from './Completion.jsx'
import { suggestionDescription } from './suggestion-evidence.js'
import SuggestionDetails from './SuggestionDetails.jsx'

export function EventJoin({event}){
  const [session,setSession]=useState(null)
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [registered,setRegistered]=useState(false)
  useEffect(()=>{
    let active=true
    async function refresh(user){
      if(!active)return
      setSession(user);setRegistered(false);if(!user)setMessage('')
      if(!user)return
      const result=await supabase.from('event_registrations').select('status').eq('event_id',event.id).eq('user_id',user.id).maybeSingle()
      if(active&&currentUser?.id===user.id&&!result.error)setRegistered(result.data?.status==='registered')
    }
    let currentUser=null
    const changed=()=>refresh(currentUser)
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>{currentUser=s?.user||null;setTimeout(()=>refresh(currentUser),0)})
    window.addEventListener('eclean-participation-changed',changed)
    return()=>{active=false;subscription.unsubscribe();window.removeEventListener('eclean-participation-changed',changed)}
  },[event.id])
  async function join(){
    setBusy(true);setMessage('')
    try{
      const r=await supabase.rpc('set_event_registration',{p_event:event.id,p_join:true})
      if(r.error)throw r.error
      setRegistered(true)
      window.dispatchEvent(new Event('eclean-participation-changed'));setMessage('Registration confirmed.')
    }catch(e){setMessage(e.message||'Registration failed.')}
    finally{setBusy(false)}
  }
  if(event.lifecycle_status!=='scheduled'||new Date(event.starts_at)<=new Date())return <small>Registration closed</small>
  return <div className="join-panel">{registered?<a href="#participation" className="secondary-btn">Registered · View my events</a>:session?<button className="primary-btn" disabled={busy} onClick={join}>{busy?'Registering…':'Register for event'}</button>:<a className="secondary-btn" href="#account">Sign in to register</a>}{message&&<p role="status">{message}</p>}</div>
}

export default function Participation({user}){
 const [data,setData]=useState(null)
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const [busy,setBusy]=useState(false)
 const [revision,setRevision]=useState(0)
 useEffect(()=>{
   const changed=()=>setRevision(n=>n+1)
   window.addEventListener('eclean-participation-changed',changed)
   window.addEventListener('eclean-events-changed',changed)
   return()=>{window.removeEventListener('eclean-participation-changed',changed);window.removeEventListener('eclean-events-changed',changed)}
 },[])
 useEffect(()=>{
   let active=true
   async function load(){
     try{
       const results=await Promise.all([
        supabase.from('event_registrations').select('id,event_id,status,volunteer_name,events(title,location,starts_at,ends_at,review_status,lifecycle_status)').eq('user_id',user.id).order('updated_at',{ascending:false}),
        supabase.from('announcements').select('id,event_id,message,created_at').order('created_at',{ascending:false}),
        supabase.from('event_updates').select('id,event_id,update_type,starts_at,ends_at,created_at').order('created_at',{ascending:false}),
        supabase.from('location_suggestions').select('id,location,category,description,review_status,created_at').order('created_at',{ascending:false})
       ])
       const failed=results.find(r=>r.error);if(failed)throw failed.error
       if(active){setData({registrations:results[0].data,announcements:results[1].data,updates:results[2].data,suggestions:results[3].data});setError('')}
     }catch(e){if(active)setError(e.message||'Unable to load participation.')}
   }
   load();return()=>{active=false}
 },[user.id,revision])
 async function mutate(operation,success){
  setBusy(true);setError('');setMessage('')
  try{const r=await operation();if(r.error)throw r.error;setMessage(success);setRevision(n=>n+1);window.dispatchEvent(new Event('eclean-participation-changed'))}
  catch(e){setError(e.message||'Request failed.')}finally{setBusy(false)}
 }
 function suggest(e){
  e.preventDefault();const f=new FormData(e.currentTarget)
  mutate(()=>supabase.from('location_suggestions').insert({location:String(f.get('location')).trim(),category:f.get('category'),description:suggestionDescription(f.get('description'),f.get('photo'),f.has('photo_consent'))}).select('id').single(),'Location suggestion submitted for review.')
 }
 return <section id="participation" aria-label="Volunteer participation">
  <div className="panel-heading"><h2>My environmental activities</h2><p>Review your registrations, organizer announcements, participation records and location suggestions.</p></div>
  {error&&<p role="alert" className="work-message">{error}</p>}{message&&<p role="status" className="work-message">{message}</p>}
  <button className="secondary-btn" onClick={()=>setRevision(n=>n+1)}>Refresh activities and updates</button>
  {!data?<p role="status">Loading participation…</p>:<>
  {!data.registrations.length&&<div className="empty"><h3>No registrations yet</h3><p>Find an approved event to start volunteering.</p><a className="primary-btn" href="#events">Explore activities</a></div>}
  {data.registrations.map(r=><article className="work-card" key={r.id}><h3>{r.events?.title||'Event'}</h3><div className="record-status"><span className={"status-tag "+(r.status==='registered'?'review-approved':'')}>{r.status}</span><span className="status-tag">{r.events?.lifecycle_status}</span><span className={"status-tag review-"+r.events?.review_status}>{r.events?.review_status}</span></div>
  {r.events&&<><p>{r.events.location} · {displayManila(r.events.starts_at)}</p>{r.events.review_status!=='approved'&&<p>Schedule awaiting review or rejected. Do not attend until an approved schedule is confirmed.</p>}</>}
  {r.status==='registered'&&<>
   <VolunteerRecord registration={r} revision={revision} />
   {data.updates.filter(u=>u.event_id===r.event_id).map(u=><p key={u.id}><strong>{u.update_type}:</strong> {displayManila(u.starts_at)} · Posted {displayManila(u.created_at)}</p>)}
   {data.announcements.filter(a=>a.event_id===r.event_id).map(a=><p key={a.id}><strong>Organizer update:</strong> {a.message} · {displayManila(a.created_at)}</p>)}
   {(new Date(r.events?.starts_at)>new Date()||r.events?.lifecycle_status==='canceled')&&<button className="secondary-btn" disabled={busy} onClick={()=>{if(window.confirm('Withdraw from this activity?'))mutate(()=>supabase.rpc('set_event_registration',{p_event:r.event_id,p_join:false}),'Registration withdrawn.')}}>Withdraw registration</button>}
  </>}
  </article>)}
  <h3 className="work-heading">Suggest an environmental activity location</h3>
  <article className="work-card"><p>Suggest a public location for organizers to consider. This is not an official pollution report or a guarantee of cleanup. Do not share private addresses or approach unsafe waste.</p>
  <form className="work-form" onSubmit={suggest}><label>Public location<input name="location" minLength={3} maxLength={250} required/></label><label>Activity type<select name="category">{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Why this location?<textarea name="description" minLength={10} maxLength={900} required/></label><label>Location photo link (optional)<input name="photo" type="url" maxLength={500} placeholder="https://…"/></label><p>Use only a shareable photo of a public site, without identifiable people, private details or sensitive location metadata. External links are not private storage.</p><label className="check-line"><input type="checkbox" name="photo_consent"/>I have permission to share this photo if a link is provided.</label><button className="primary-btn" disabled={busy}>Submit suggestion</button></form></article>
  <h3 className="work-heading">Community location suggestions</h3>
  {!data.suggestions.length&&<p>No suggestions available.</p>}
  {data.suggestions.map(s=><article className="work-card" key={s.id}><h3>{s.location}</h3><p>{s.category} · {s.review_status}</p><SuggestionDetails description={s.description}/></article>)}
  </>}
 </section>
}

export function ParticipantManager({event}){
 const [rows,setRows]=useState([])
 const [announcements,setAnnouncements]=useState([])
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 const [revision,setRevision]=useState(0)
 const [busy,setBusy]=useState(false)
 useEffect(()=>{
  let active=true
  Promise.all([supabase.from('event_registrations').select('id,volunteer_name,status,created_at').eq('event_id',event.id).order('created_at'),supabase.from('announcements').select('id,message,created_at').eq('event_id',event.id).order('created_at',{ascending:false})]).then(r=>{
   if(!active)return;const failed=r.find(x=>x.error);if(failed)setError(failed.error.message);else{setRows(r[0].data);setAnnouncements(r[1].data);setError('')}
  })
  return()=>{active=false}
 },[event.id,revision])
 async function post(e){
  e.preventDefault();const form=e.currentTarget;const f=new FormData(form);setBusy(true);setMessage('');setError('')
  try{const r=await supabase.from('announcements').insert({event_id:event.id,message:String(f.get('message')).trim()}).select('id').single();if(r.error)throw r.error;setMessage('Announcement published.');form.reset();setRevision(n=>n+1);window.dispatchEvent(new Event('eclean-participation-changed'))}
  catch(err){setError(err.message||'Announcement failed.')}finally{setBusy(false)}
 }
 return <details><summary>Participants and announcements</summary>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  <p>{rows.filter(r=>r.status==='registered').length} / {event.capacity} registered</p>
  <button className="secondary-btn" onClick={()=>setRevision(n=>n+1)}>Refresh participant list</button>
  {!rows.length&&<p className="field-help">No participants yet.</p>}<ul className="participant-list">{rows.map(r=><li key={r.id}><strong>{r.volunteer_name}</strong><span className={"status-tag "+(r.status==='registered'?'review-approved':'')}>{r.status}</span></li>)}</ul>
  {event.review_status==='approved'&&event.lifecycle_status==='scheduled'&&<form className="work-form" onSubmit={post}><label>Announcement to registered volunteers<textarea name="message" minLength={3} maxLength={1500} required/></label><button className="primary-btn" disabled={busy}>Publish announcement</button></form>}
  {announcements.map(a=><p key={a.id}>{a.message} · {displayManila(a.created_at)}</p>)}
 </details>
}
