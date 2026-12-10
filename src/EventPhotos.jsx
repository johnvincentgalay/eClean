import {useEffect,useRef,useState} from 'react'
import {supabase} from './supabase.js'
import Icon from './Icon.jsx'
import {evidenceBucket,evidenceTypes,photoPath,validatePhoto} from './event-media.js'

export function PrivatePhoto({path,label}){
 const [open,setOpen]=useState(false),[state,setState]=useState({url:'',error:''})
 useEffect(()=>{
  if(!open||!path)return
  let active=true,url=''
  setState({url:'',error:''})
  ;(async()=>{
   try{
    const result=await supabase.storage.from(evidenceBucket).download(path)
    if(result.error)throw result.error
    if(!evidenceTypes.includes(result.data.type.split(';')[0]))throw new Error('Unsupported image format.')
    if(!active)return
    url=URL.createObjectURL(result.data)
    setState({url,error:''})
   }catch(e){if(active)setState({url:'',error:e.message||'Unable to load photo.'})}
  })()
  return()=>{active=false;if(url)URL.revokeObjectURL(url)}
 },[open,path])
 return <div className="evidence-view">
  <button type="button" className="secondary-btn" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?'Hide':'View'} {label.toLowerCase()} photo</button>
  {open&&(state.error?<p role="alert">{state.error}</p>:state.url?<img src={state.url} alt={label+' activity documentation'} className="evidence-image"/>:<p role="status">Loading photo…</p>)}
 </div>
}

export function EvidenceSlot({eventId,slot,uploaded,busy,consent,onMutate}){
 const [file,setFile]=useState(null),[error,setError]=useState('')
 const input=useRef(null)
 const label=slot==='before'?'Before activity':'After activity'
 const path=photoPath(eventId,slot)
 function select(e){
  setError('');setFile(null)
  if(!e.target.files?.length)return
  try{setFile(validatePhoto(e.target.files[0]))}catch(err){setError(err.message);e.target.value=''}
 }
 async function upload(){
  if(!consent){setError('Confirm permission to share these photos first.');return}
  try{
   validatePhoto(file)
   const ok=await onMutate(()=>supabase.storage.from(evidenceBucket).upload(path,file,{contentType:file.type,upsert:false}),label+' photo uploaded.')
   if(ok){setFile(null);if(input.current)input.current.value=''}
  }catch(e){setError(e.message)}
 }
 return <div className="evidence-slot">
  <div className="evidence-heading"><Icon name="file" size={20}/><strong>{label} photo</strong><span className="status-tag">{uploaded?'Uploaded':'Optional'}</span></div>
  {uploaded?<><PrivatePhoto path={path} label={label}/><button className="secondary-btn" type="button" disabled={busy} onClick={()=>{if(window.confirm('Remove this draft photo?'))onMutate(()=>supabase.storage.from(evidenceBucket).remove([path]),label+' photo removed.')}}>Remove photo</button></>:<>
   <label>Choose {slot} photo<input ref={input} type="file" accept={evidenceTypes.join(',')} disabled={busy} onChange={select}/></label>
   {file&&<p className="evidence-filename">{file.name}</p>}
   <button className="secondary-btn" type="button" disabled={busy||!file||!consent} onClick={upload}>Upload photo</button>
  </>}
  {error&&<p role="alert">{error}</p>}
 </div>
}
