import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { events } from './events.js'

export function usePublicEvents(){
  const refresh=()=>window.dispatchEvent(new Event('eclean-events-changed'))
  const [state,setState]=useState({items:supabase?[]:events,loading:!!supabase,error:''})
  useEffect(()=>{
    if(!supabase)return
    let active=true, version=0
    async function load(){
      const current=++version
      setState(s=>({...s,loading:true,error:''}))
      const result=await supabase.from('events').select('id,title,category,location,description,starts_at,ends_at,capacity,lifecycle_status,supplies,participant_instructions,safety_plan,waste_handover_plan,organizations(name)').eq('review_status','approved').order('starts_at')
      if(!active||current!==version)return
      if(result.error)setState({items:[],loading:false,error:'Unable to load published activities. Please try again.'})
      else setState({items:result.data.map(e=>({...e,organizer:e.organizations?.name||'Individual organizer'})),loading:false,error:''})
    }
    load()
    window.addEventListener('eclean-events-changed',load)
    return()=>{active=false;window.removeEventListener('eclean-events-changed',load)}
  },[])
  return {...state, demo:!supabase, refresh}
}
