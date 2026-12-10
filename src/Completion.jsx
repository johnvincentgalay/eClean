import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { attendanceCsv, safePhotoUrl, serviceTime } from './records.js'

export function PhotoLinks({report}){
 return <>{[['Before activity',report.before_photo_url],['After activity',report.after_photo_url]].map(([label,value])=>{
  const url=safePhotoUrl(value)
  return url?<p key={label}><a className="secondary-btn" href={url} target="_blank" rel="noopener noreferrer">{label} photo ↗</a></p>:null
 })}</>
}

export function CompletionManager({event}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0)
 const editable=event.review_status==='approved'&&event.lifecycle_status==='scheduled'&&new Date(event.ends_at)<=new Date()
 useEffect(()=>{
  let active=true
  async function load(){
   const r=await supabase.from('event_registrations').select('id,volunteer_name,status').eq('event_id',event.id).order('volunteer_name')
   if(r.error){if(active)setError(r.error.message);return}
   const attendance=r.data.length?await supabase.from('attendance').select('registration_id,status,service_minutes').in('registration_id',r.data.map(x=>x.id)):{data:[]}
   const report=await supabase.from('event_outcomes').select('summary,before_photo_url,after_photo_url,completed_at').eq('event_id',event.id).maybeSingle()
   if(!active)return
   if(attendance.error||report.error)setError((attendance.error||report.error).message)
   else{setData({rows:r.data,attendance:attendance.data,report:report.data});setError('')}
  }
  load();return()=>{active=false}
 },[event.id,event.lifecycle_status,revision])
 async function mutate(name,args,success){
  setBusy(true);setError('');setMessage('')
  try{const r=await supabase.rpc(name,args);if(r.error)throw r.error;setMessage(success);setRevision(n=>n+1);window.dispatchEvent(new Event('eclean-events-changed'));window.dispatchEvent(new Event('eclean-participation-changed'))}
  catch(e){setError(e.message||'Unable to save.')}finally{setBusy(false)}
 }
 function save(e,row){
  e.preventDefault();const f=new FormData(e.currentTarget);const status=f.get('status')
  mutate('record_event_attendance',{p_registration:row.id,p_status:status,p_minutes:status==='absent'?0:f.get('minutes')===''?null:Number(f.get('minutes'))},'Attendance saved.')
 }
 function finalize(e){
  e.preventDefault();const f=new FormData(e.currentTarget);const before=String(f.get('before')).trim(),after=String(f.get('after')).trim()
  if((before&&!safePhotoUrl(before))||(after&&!safePhotoUrl(after))){setError('Use valid HTTPS photo links.');return}
  if((before||after)&&!f.has('consent')){setError('Confirm media consent before submitting links.');return}
  const issue=f.has('certificates')
  if(window.confirm('Finalize this event? Attendance and the report will be locked. '+(issue?'Certificates will be issued to confirmed attendees.':'No certificates will be issued.')))
   mutate('finalize_event_with_options',{p_event:event.id,p_summary:String(f.get('summary')).trim(),p_before:before,p_after:after,p_consent:f.has('consent'),p_issue_certificates:issue},issue?'Event completed. Certificates issued.':'Event completed without certificates.')
 }
 function download(){
  const blob=new Blob(['\uFEFF',attendanceCsv(data.rows,data.attendance)],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='eclean-attendance-'+event.id+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <details><summary>Attendance and event completion</summary>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  <button className="secondary-btn" onClick={()=>setRevision(n=>n+1)}>Refresh records</button>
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
    <label>Before photo link (optional)<input name="before" type="url" maxLength={2000}/></label><label>After photo link (optional)<input name="after" type="url" maxLength={2000}/></label>
    <label className="check-line"><input type="checkbox" name="consent"/>I confirm permission to share the linked photographs with registered participants. Do not include sensitive information.</label>
    <label className="check-line"><input type="checkbox" name="certificates"/>Issue participation certificates to volunteers marked present (optional).</label>
    <button className="primary-btn" disabled={busy||data.rows.some(r=>r.status==='registered'&&!data.attendance.some(a=>a.registration_id===r.id))}>Complete event</button>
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
   supabase.from('event_outcomes').select('summary,before_photo_url,after_photo_url,completed_at').eq('event_id',registration.event_id).maybeSingle()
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
