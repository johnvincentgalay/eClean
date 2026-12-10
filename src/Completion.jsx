import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { attendanceCsv, safePhotoUrl, serviceTime } from './records.js'
import { EvidenceSlot, PrivatePhoto } from './EventPhotos.jsx'
import { evidenceBucket } from './event-media.js'

export function PhotoLinks({report}){
 return <div className="evidence-grid">{[['Before activity',report.before_photo_url,report.before_photo_path],['After activity',report.after_photo_url,report.after_photo_path]].map(([label,value,path])=>{
  if(path)return <PrivatePhoto key={label} path={path} label={label}/>
  const url=safePhotoUrl(value)
  return url?<p key={label}><a className="secondary-btn" href={url} target="_blank" rel="noopener noreferrer">{label} photo ↗</a></p>:null
 })}</div>
}

export function CompletionManager({event}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0)
 const [consent,setConsent]=useState(false),[photos,setPhotos]=useState([]),[mediaReady,setMediaReady]=useState(false),[mediaError,setMediaError]=useState('')
 const editable=event.review_status==='approved'&&event.lifecycle_status==='scheduled'&&new Date(event.ends_at)<=new Date()
 useEffect(()=>{
  let active=true
  async function load(){
   const r=await supabase.from('event_registrations').select('id,volunteer_name,status').eq('event_id',event.id).order('volunteer_name')
   if(r.error){if(active)setError(r.error.message);return}
   const attendance=r.data.length?await supabase.from('attendance').select('registration_id,status,service_minutes').in('registration_id',r.data.map(x=>x.id)):{data:[]}
   const report=await supabase.from('event_outcomes').select('summary,before_photo_url,after_photo_url,before_photo_path,after_photo_path,completed_at').eq('event_id',event.id).maybeSingle()
   if(!active)return
   if(attendance.error||report.error)setError((attendance.error||report.error).message)
   else{setData({rows:r.data,attendance:attendance.data,report:report.data})}
  }
  setMediaReady(false)
  load()
  if(editable)supabase.storage.from(evidenceBucket).list(event.id,{limit:10}).then(result=>{
   if(!active)return
   if(result.error){setMediaError(result.error.message);setMediaReady(false)}
   else{setPhotos(result.data.filter(p=>['before','after'].includes(p.name)).map(p=>p.name));setMediaError('');setMediaReady(true)}
  }).catch(err=>{if(active){setMediaError(err.message||'Unable to load photos.');setMediaReady(false)}})
  return()=>{active=false}
 },[event.id,event.lifecycle_status,editable,revision])
 async function mutate(name,args,success){
  setBusy(true);setError('');setMessage('')
  try{const r=await supabase.rpc(name,args);if(r.error)throw r.error;setMessage(success);setRevision(n=>n+1);window.dispatchEvent(new Event('eclean-events-changed'));window.dispatchEvent(new Event('eclean-participation-changed'))}
  catch(e){setError(e.message||'Unable to save.')}finally{setBusy(false)}
 }
 async function mutatePhoto(operation,success){
  setBusy(true);setError('');setMessage('')
  try{const result=await operation();if(result.error)throw result.error;setMessage(success);return true}
  catch(e){setError(e.message||'Unable to save photo.');return false}
  finally{setMediaReady(false);setRevision(n=>n+1);setBusy(false)}
 }
 function save(e,row){
  e.preventDefault();const f=new FormData(e.currentTarget);const status=f.get('status')
  mutate('record_event_attendance',{p_registration:row.id,p_status:status,p_minutes:status==='absent'?0:f.get('minutes')===''?null:Number(f.get('minutes'))},'Attendance saved.')
 }
 function finalize(e){
  e.preventDefault();const f=new FormData(e.currentTarget)
  if(!mediaReady){setError('Refresh photo records before finalizing.');return}
  if(photos.length&&!consent){setError('Confirm photo sharing consent before completion.');return}
  if(e.currentTarget.querySelector('input[type=file]')&&[...e.currentTarget.querySelectorAll('input[type=file]')].some(input=>input.files?.length)){setError('Upload or clear selected photos before completing the event.');return}
  const issue=f.has('certificates')
  if(window.confirm('Finalize this event? Attendance and the report will be locked. '+(issue?'Certificates will be issued to confirmed attendees.':'No certificates will be issued.')))
   mutate('finalize_event_with_media',{p_event:event.id,p_summary:String(f.get('summary')).trim(),p_consent:consent,p_issue_certificates:issue},issue?'Event completed. Certificates issued.':'Event completed without certificates.')
 }
 function download(){
  const blob=new Blob(['\uFEFF',attendanceCsv(data.rows,data.attendance)],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='eclean-attendance-'+event.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <details><summary>Attendance and event completion</summary>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  <button className="secondary-btn" disabled={busy} onClick={()=>{setError('');setRevision(n=>n+1)}}>Refresh records</button>
  {!data?<p>Loading records…</p>:<>
   <p>{data.attendance.length} of {data.rows.filter(r=>r.status==='registered').length} registered volunteers recorded.</p>
   <button className="secondary-btn" onClick={download}>Download attendance CSV</button>
   {!editable&&!data.report&&<p>Attendance opens after the approved event ends. Canceled events cannot be completed.</p>}
   {data.rows.filter(r=>r.status==='registered').map(row=>{
    const record=data.attendance.find(a=>a.registration_id===row.id)
    return <div className="attendance-row" key={row.id}><strong>{row.volunteer_name}</strong><p>{record?record.status+(record.status==='present'?' · '+serviceTime(record.service_minutes):''):'Not recorded'}</p>
     {editable&&<AttendanceForm key={row.id+':'+(record?.status||'')+':'+(record?.service_minutes||0)} row={row} record={record} busy={busy} save={save} max={Math.min(10080,Math.floor((new Date(event.ends_at)-new Date(event.starts_at))/60000))}/>}
    </div>
   })}
   {data.report?<div className="work-card"><h3>Completed event report</h3><p>{data.report.summary}</p><p>Completed {displayManila(data.report.completed_at)}</p><PhotoLinks report={data.report}/></div>:editable&&<form className="work-form" onSubmit={finalize}>
    <h3>Finalize event</h3><label>Outcome report<textarea name="summary" minLength={10} maxLength={2000} required placeholder="Describe actual activities and results."/></label>
    <div className="evidence-section">
     <h3>Activity documentation (optional)</h3>
     <p>Upload one before and one after photo. JPEG, PNG or WebP, up to 5 MB each. Only organizers can view drafts; registered volunteers can view consented photos after completion.</p>
     <label className="check-line"><input type="checkbox" name="consent" checked={consent} onChange={e=>setConsent(e.target.checked)} disabled={busy}/>I confirm permission to share the photos with registered participants. Avoid faces, private details and location metadata without consent.</label>
     {mediaError&&<p role="alert">{mediaError} Refresh records to retry.</p>}
     {!mediaReady&&!mediaError&&<p role="status">Loading photo records…</p>}
     <div className="evidence-grid">{['before','after'].map(slot=><EvidenceSlot key={slot} eventId={event.id} slot={slot} uploaded={photos.includes(slot)} busy={busy||!mediaReady} consent={consent} onMutate={mutatePhoto}/>)}</div>
    </div>
    <label className="check-line"><input type="checkbox" name="certificates"/>Issue participation certificates to volunteers marked present (optional).</label>
    <button className="primary-btn" disabled={busy||!mediaReady||data.rows.some(r=>r.status==='registered'&&!data.attendance.some(a=>a.registration_id===r.id))}>Complete event</button>
   </form>}
  </>}
 </details>
}

function AttendanceForm({row,record,busy,save,max}){
 const [status,setStatus]=useState(record?.status||'present')
 return <form className="work-form" onSubmit={e=>save(e,row)}><label>Attendance<select name="status" value={status} onChange={e=>setStatus(e.target.value)}><option value="present">Present</option><option value="absent">Absent</option></select></label>
 {status==='present'&&<label>Confirmed service minutes (optional)<input type="number" name="minutes" min="1" max={max} step="1" defaultValue={record?.service_minutes??''}/><small>Leave blank if service time is not being recorded.</small></label>}
 <button className="primary-btn" disabled={busy}>Save attendance</button></form>
}

export function VolunteerRecord({registration,revision}){
 const [data,setData]=useState(null),[error,setError]=useState('')
 useEffect(()=>{
  let active=true
  Promise.all([
   supabase.from('attendance').select('status,service_minutes').eq('registration_id',registration.id).maybeSingle(),
   supabase.from('certificates').select('id,issued_at').eq('registration_id',registration.id).maybeSingle(),
   supabase.from('event_outcomes').select('summary,before_photo_url,after_photo_url,before_photo_path,after_photo_path,completed_at').eq('event_id',registration.event_id).maybeSingle()
  ]).then(r=>{if(!active)return;const failed=r.find(x=>x.error);if(failed)setError(failed.error.message);else{setData({attendance:r[0].data,certificate:r[1].data,report:r[2].data});setError('')}})
  return()=>{active=false}
 },[registration.id,registration.events?.lifecycle_status,revision])
 if(error)return <p role="alert">{error}</p>
 if(!data)return null
 return <><p>{data.attendance?'Attendance: '+data.attendance.status+(data.attendance.status==='present'?' · '+serviceTime(data.attendance.service_minutes):''):'Attendance not recorded yet.'}</p>
 {data.report&&<details><summary>Event outcomes</summary><p>{data.report.summary}</p><PhotoLinks report={data.report}/></details>}
 {data.certificate&&data.attendance?.status==='present'&&registration.events?.lifecycle_status==='completed'&&<Certificate registration={registration} certificate={data.certificate} minutes={data.attendance.service_minutes}/>}</>
}
function Certificate({registration,certificate,minutes}){
 function print(e){
  const target=e.currentTarget.closest('.certificate-wrap')
  target.classList.add('certificate-print')
  try{window.print()}finally{target.classList.remove('certificate-print')}
 }
 return <div className="certificate-wrap"><div className="certificate-body"><p className="eyebrow">ECLEAN · PARTICIPATION RECORD</p><h2>Certificate of Participation</h2><p>This confirms that</p><h3>{registration.volunteer_name}</h3><p>participated in {registration.events.title} on {displayManila(registration.events.starts_at)}.</p>{minutes!=null&&<p>Confirmed service: {serviceTime(minutes)}</p>}<p>Issued: {displayManila(certificate.issued_at)}</p><p className="certificate-id">Record ID: {certificate.id}</p><small>Organizer-confirmed participation record. Not an accredited credential.</small></div><button className="secondary-btn" onClick={print}>Print / Save certificate as PDF</button></div>
}
