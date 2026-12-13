import { useEffect,useState } from 'react'
import Icon from './Icon.jsx'
import SuggestionDetails from './SuggestionDetails.jsx'
const metricIcons={organizations:'users',pending_organizations:'users',pending_events:'calendar',pending_suggestions:'pin',completed_events:'check',registered_participations:'users',confirmed_minutes:'clock',upcoming_events:'calendar',certificates:'award'}
import { supabase } from './supabase.js'
import { displayManila } from './event-time.js'
import { serviceTime,csvCell } from './records.js'

const labels={organizations:'Approved organizations',pending_organizations:'Organizations awaiting review',pending_events:'Events awaiting review',pending_suggestions:'Suggestions awaiting review',completed_events:'Completed activities',registered_participations:'Active registrations',confirmed_minutes:'Confirmed service time',upcoming_events:'Upcoming activities',certificates:'Certificates'}
export function Metrics({scope,orgId=null,revision=0}){
 const [state,setState]=useState({data:null,error:''})
 useEffect(()=>{
  let active=true
  async function load(){
   const r=await supabase.rpc('dashboard_metrics',{p_scope:scope,p_org:orgId})
   if(active)setState({data:r.error?null:r.data,error:r.error?.message||''})
  }
  setState({data:null,error:''});load()
  window.addEventListener('eclean-events-changed',load);window.addEventListener('eclean-participation-changed',load)
  return()=>{active=false;window.removeEventListener('eclean-events-changed',load);window.removeEventListener('eclean-participation-changed',load)}
 },[scope,orgId,revision])
 if(state.error)return <p className="work-message" role="alert">{state.error}</p>
 if(!state.data)return <p role="status">Loading dashboard totals…</p>
 function download(){
  const rows=[['Metric','Value'],...Object.entries(state.data).map(([k,v])=>[labels[k]||k,k==='confirmed_minutes'?serviceTime(v):v])]
  const url=URL.createObjectURL(new Blob(['\uFEFF',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a');a.href=url;a.download='eclean-'+scope+'-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <><div className="metric-grid">{Object.entries(state.data).map(([k,v])=><div className="metric-card" key={k}><span className="metric-icon"><Icon name={metricIcons[k]} size={20}/></span><span>{labels[k]||k}</span><strong>{k==='confirmed_minutes'?serviceTime(v):v.toLocaleString()}</strong></div>)}</div><button className="secondary-btn" onClick={download}><Icon name="download" size={18}/>Download summary CSV</button></>
}
export default function AdminDashboard({onReview}){
 const [data,setData]=useState(null),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[revision,setRevision]=useState(0),[tab,setTab]=useState('organization')
 const [page,setPage]=useState(0)
 useEffect(()=>{
  let active=true
  async function load(){
   const results=await Promise.all([
    supabase.from('organizations').select('id,name,description').eq('review_status','pending').order('created_at').limit(100),
    supabase.from('events').select('id,title,description,organization_id,organizations(name),category,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan').eq('review_status','pending').eq('lifecycle_status','scheduled').order('created_at').limit(100),
    supabase.from('location_suggestions').select('id,location,category,description').eq('review_status','pending').order('created_at').limit(100),
    supabase.from('review_history').select('id,target_type,target_label,decision,note,reviewer_id,created_at').order('created_at',{ascending:false}).range(page*25,page*25+24)
   ])
   if(!active)return
   const failed=results.find(r=>r.error)
   if(failed){setError(failed.error.message);setData(null)}
   else{setData({organization:results[0].data,event:results[1].data,suggestion:results[2].data,history:results[3].data});setError('')}
  }
  load()
  return()=>{active=false}
 },[revision,page])
 async function review(e,item){
  e.preventDefault();const form=e.currentTarget;const note=String(new FormData(form).get('note')).trim()
  const decision=e.nativeEvent.submitter?.value
  if(!['approved','rejected'].includes(decision))return
  if(decision==='rejected'&&note.length<3){setError('Provide a rejection reason.');return}
  setBusy(true);setError('');setMessage('')
  try{
   const r=await supabase.rpc('review_submission',{p_type:tab,p_id:item.id,p_decision:decision,p_note:note})
   if(r.error)throw r.error
   setMessage('Review recorded.');setRevision(v=>v+1);onReview?.()
   window.dispatchEvent(new Event('eclean-events-changed'));window.dispatchEvent(new Event('eclean-participation-changed'))
  }catch(err){setError(err.message||'Review failed.')}finally{setBusy(false)}
 }
 return <section id="admin-workspace" aria-label="Administrator dashboard"><div className="panel-heading"><h2>Administrator dashboard</h2><p>Review submissions and monitor environmental activity across the platform.</p></div>
  <Metrics scope="admin" revision={revision}/>
  <div className="workspace-nav review-nav" aria-label="Review queue filters">{[['organization','Organizations'],['event','Events'],['suggestion','Location suggestions'],['history','Review history']].map(([value,label])=><button key={value} aria-pressed={tab===value} className={tab===value?'primary-btn':'secondary-btn'} onClick={()=>setTab(value)}>{label}{value!=='history'&&data?' ('+data[value].length+(data[value].length===100?'+':'')+')':''}</button>)}<button className="secondary-btn" onClick={()=>setRevision(v=>v+1)}>Refresh</button></div>
  {error&&<p className="work-message" role="alert">{error}</p>}{message&&<p className="work-message" role="status">{message}</p>}
  {!data?<p className="empty" role="status">{error?'Review workspace unavailable. Use Refresh to retry.':'Loading review workspace…'}</p>:tab==='history'?<>
  {!data.history.length&&<p>No recorded decisions on this page.</p>}
  {data.history.map(h=><article className="work-card" key={h.id}><h3>{h.target_label}</h3><p>{h.target_type} · {h.decision} · {displayManila(h.created_at)}</p><p>{h.note||'No note recorded'}</p><small>Reviewer ID: {h.reviewer_id}</small></article>)}
  <div className="work-actions"><button className="secondary-btn" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page+1}</span><button className="secondary-btn" disabled={data.history.length<25} onClick={()=>setPage(p=>p+1)}>Next</button></div>
  </>:<>
  <p>Showing up to 100 pending submissions, oldest first. Review decisions are recorded in the audit history.</p>
  {!data[tab].length&&<p>No pending submissions.</p>}
  {data[tab].map(item=><article className="work-card" key={item.id}><h3>{item.name||item.title||item.location}</h3>{tab==='suggestion'?<SuggestionDetails description={item.description}/>:<p>{item.description}</p>}
   {tab==='event'&&<><p><strong>Host:</strong> {item.organizations?.name||'Individual organizer'}</p><dl className="review-facts"><div><dt>Activity</dt><dd>{item.category}</dd></div><div><dt>Location</dt><dd>{item.location}</dd></div><div><dt>Capacity</dt><dd>{item.capacity}</dd></div><div><dt>Schedule</dt><dd>{displayManila(item.starts_at)} – {displayManila(item.ends_at)}</dd></div></dl>{[['Site permission',item.permission_confirmed?'Confirmed by organizer':'Not confirmed'],['Supplies',item.supplies],['Instructions',item.participant_instructions],['Safety',item.safety_plan],['Waste handover',item.waste_handover_plan]].map(([label,value])=><p key={label} className="event-instructions"><strong>{label}: </strong>{value}</p>)}<small>Administrator approval is not a site permit or safety certification.</small></>}
   {tab==='suggestion'&&<p>{item.category}</p>}
   <form className="work-form" onSubmit={e=>review(e,item)}><label>Review note (required for rejection)<textarea name="note" maxLength={1000} placeholder="Administrative reason; do not include sensitive information"/></label><div className="work-actions"><button className="primary-btn" type="submit" value="approved" disabled={busy}>Approve</button><button className="secondary-btn danger-btn" type="submit" value="rejected" disabled={busy}>Reject</button></div></form>
  </article>)}
  </>}
 </section>
}
