export const workspaceSections=[
 {id:'workspace-overview',label:'Overview',description:'Your participation at a glance'},
 {id:'profile-workspace',label:'Profile & organizations',description:'Manage your account and memberships'},
 {id:'participation',label:'My activities',description:'Registrations, updates and records'},
 {id:'event-workspace',label:'Manage events',description:'Organize activities and manage attendance'},
 {id:'admin-workspace',label:'Administration',description:'Review submissions and monitor activity'}
]
export function availableSections({organizer=false,admin=false}={}){
 return workspaceSections.filter(s=>(s.id!=='event-workspace'||organizer)&&(s.id!=='admin-workspace'||admin))
}
export function resolveSection(hash,sections){
 const id=String(hash||'').replace(/^#/,'')
 return sections.some(s=>s.id===id)?id:'workspace-overview'
}
export function activityStatus(event,now=Date.now()){
 if(event.lifecycle_status==='canceled')return 'Canceled'
 if(event.lifecycle_status==='completed')return 'Completed'
 if(!event.starts_at)return 'Sample'
 if(new Date(event.ends_at).getTime()<=now)return 'Ended'
 if(new Date(event.starts_at).getTime()<=now)return 'In progress'
 return 'Upcoming'
}
export function filterActivityStatus(items,status,now=Date.now()){
 return status==='All statuses'?items:items.filter(e=>activityStatus(e,now)===status)
}
