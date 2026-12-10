import { useEffect,useState } from 'react'
import { availableSections,resolveSection } from './workspace-navigation.js'

export function useWorkspaceNavigation(organizer,admin,ready){
 const sections=availableSections({organizer,admin})
 const [hash,setHash]=useState(()=>window.location.hash)
 useEffect(()=>{
  const changed=()=>setHash(window.location.hash)
  window.addEventListener('hashchange',changed)
  return()=>window.removeEventListener('hashchange',changed)
 },[])
 const active=resolveSection(hash,sections)
 useEffect(()=>{
  if(ready&&sections.some(s=>'#'+s.id===hash))document.getElementById('workspace-panel')?.scrollIntoView({block:'start'})
 },[hash,active,ready])
 return {sections,active}
}
export default function WorkspaceNav({sections,active}){
 return <nav className="workspace-sidebar" aria-label="Workspace navigation">
  <p className="sidebar-label">WORKSPACE</p>
  {sections.map(s=><a key={s.id} href={'#'+s.id} aria-current={active===s.id?'page':undefined}><span>{s.label}</span><small>{s.description}</small></a>)}
 </nav>
}
