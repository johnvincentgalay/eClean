import { useEffect, useState } from 'react'
import Account from './Account.jsx'
import Icon from './Icon.jsx'
import { EventJoin } from './Participation.jsx'
import { categories, filterEvents } from './events.js'
import { usePublicEvents } from './usePublicEvents.js'
import { displayManila } from './event-time.js'
import { activityStatus, filterActivityStatus } from './workspace-navigation.js'

const activityTypes=[
 {name:categories[0],icon:'cleanup',description:'Keep shared spaces and waterways clean.'},
 {name:categories[1],icon:'tree',description:'Help restore green spaces in our community.'},
 {name:categories[2],icon:'recycle',description:'Support segregation and responsible recycling.'},
 {name:categories[3],icon:'leaf',description:'Take part in other environmental initiatives.'}
]
const steps=[['calendar','Plan an activity','Individuals and organizations create activities.'],['shield','Review & approval','Administrators review submissions.'],['users','Join and participate','Volunteers register for approved events.'],['file','Document results','Organizers record participation and outcomes.']]
const activityIcon=name=>activityTypes.find(t=>t.name===name)?.icon||'leaf'

export default function App() {
  const [hash,setHash]=useState(()=>window.location.hash)
  useEffect(()=>{const update=()=>setHash(window.location.hash);window.addEventListener('hashchange',update);return()=>window.removeEventListener('hashchange',update)},[])
  const workspaceView=['#account','#workspace-overview','#profile-workspace','#participation','#event-workspace','#admin-workspace'].includes(hash)
  useEffect(()=>{
    if(workspaceView){if(hash==='#account')document.getElementById('account')?.scrollIntoView({block:'start'})}
    else if(['#main','#events','#organizers'].includes(hash))document.getElementById(hash.slice(1))?.scrollIntoView({block:'start'})
  },[hash,workspaceView])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All activities')
  const [status,setStatus]=useState('All statuses')
  const { items, demo, loading, error, refresh } = usePublicEvents()
  const visible = filterActivityStatus(filterEvents(items, query, category),demo?'All statuses':status)
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell nav"><a className="brand" href="#main" aria-label="eClean home"><span className="brand-mark"><Icon name="leaf" size={24}/></span><span className="brand-text">eClean<small>COMMUNITY IN ACTION</small></span></a>
          <nav aria-label="Main navigation"><a href="#events" aria-current={!workspaceView&&hash==="#events"?"location":undefined}>Explore events</a><a href="#organizers" aria-current={!workspaceView&&hash==="#organizers"?"location":undefined}>For organizers</a><a className="nav-account" href="#account" aria-current={workspaceView?"page":undefined}>My workspace <Icon name="arrow" size={17}/></a></nav>
        </div>
      </header>
      <main id="main" className={workspaceView?"shell workspace-page":"shell"}>
        <div hidden={workspaceView}>
        <section className="hero" aria-label="Welcome to eClean">
          <div className="hero-copy">
            <p className="eyebrow">ILIGAN CITY · COMMUNITY ACTION</p>
            <h1>Small actions.<br/><span>Cleaner communities.</span></h1>
            <p className="intro">Find environmental activities created by individuals and organizations, then join the work happening in our community.</p>
            <div className="hero-actions"><a href="#events" className="cta">Explore activities <Icon name="arrow" size={19}/></a><a href="#event-workspace" className="hero-secondary">Host an activity</a></div>
            <div className="hero-principles"><span><Icon name="users"/>Community-led</span><span><Icon name="shield"/>Reviewed activities</span><span><Icon name="leaf"/>Environmental action</span></div>
          </div>
          <div className="hero-panel">
            <p className="eyebrow">HOW ECLEAN WORKS</p><h2>From intention to action.</h2>
            <ol className="hero-steps">{steps.map(([icon,title,description],i)=><li key={title}><span className="step-icon"><Icon name={icon}/></span><span className="step-copy"><strong>{title}</strong><small>{description}</small></span><span className="step-number" aria-hidden="true">0{i+1}</span></li>)}</ol>
          </div>
        </section>
        <section className="section activity-types" aria-labelledby="types-heading">
          <div className="section-heading"><div><p className="eyebrow">WAYS TO GET INVOLVED</p><h2 id="types-heading">Make a difference, your way.</h2></div><p className="section-note">Choose an activity that matches your interests.</p></div>
          <div className="type-grid">{activityTypes.map(type=><button type="button" className="type-card" key={type.name} aria-pressed={category===type.name} onClick={()=>{setCategory(type.name);setQuery('');setStatus('All statuses');document.getElementById('events')?.scrollIntoView({block:'start'})}}><span className="type-icon"><Icon name={type.icon} size={28}/></span><strong>{type.name}</strong><span className="type-description">{type.description}</span><span className="type-arrow"><Icon name="arrow" size={18}/></span></button>)}</div>
        </section>
        {demo && <aside className="notice" aria-label="Prototype notice"><strong>Development preview</strong> · All activities below are fictional examples. Account features require a configured development database.</aside>}
        <section id="events" className="section">
          <div className="section-heading"><div><p className="eyebrow">GET INVOLVED</p><h2>Explore environmental activities</h2></div><span className="count" aria-live="polite">{visible.length} {demo ? (visible.length===1?'example':'examples') : (visible.length===1?'activity':'activities')}</span></div>
          <div className="directory-toolbar"><div className="filters"><label>Search activities<span className="search-wrap"><Icon name="search" size={18}/><input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by title or location" /></span></label>
          <label>Activity type<select value={category} onChange={e => setCategory(e.target.value)}>{['All activities', ...categories].map(value => <option key={value}>{value}</option>)}</select></label>{!demo&&<label>Activity status<select value={status} onChange={e=>setStatus(e.target.value)}>{['All statuses','Upcoming','In progress','Ended','Completed','Canceled'].map(value=><option key={value}>{value}</option>)}</select></label>}</div>
          <div className="directory-actions"><button className="secondary-btn" onClick={()=>{setQuery('');setCategory('All activities');setStatus('All statuses')}}>Clear filters</button>{!demo&&<button className="secondary-btn" onClick={refresh} disabled={loading}><Icon name="refresh" size={17}/>Refresh activities</button>}</div></div>
          {loading && <p className="empty" role="status">Loading activities…</p>}{error && <p className="work-message" role="alert">{error} <button className="secondary-btn" onClick={refresh}>Retry</button></p>}
          <div className="event-grid">{visible.map(event => <article key={event.id} className="event-card"><div className="event-tags"><span className="tag"><Icon name={activityIcon(event.category)} size={17}/>{event.category}</span><span className={'status-tag status-'+activityStatus(event).toLowerCase().replaceAll(' ','-')}>{activityStatus(event)}</span></div><h3>{event.title}</h3><p className="location"><Icon name="pin" size={17}/>{event.location}</p><p className="event-description">{event.description}</p>{!demo && <><dl className="event-facts"><div><dt>Start</dt><dd>{displayManila(event.starts_at)}</dd></div><div><dt>End</dt><dd>{displayManila(event.ends_at)}</dd></div><div><dt>Capacity</dt><dd>{event.capacity} volunteers</dd></div></dl><small>Philippine time (UTC+8)</small><details><summary>Activity, safety &amp; waste details</summary><div className="notice"><strong>Volunteer safety reminder</strong><p>Do not enter rivers, canals, drains, culverts, floodwater, unstable banks or restricted areas. Do not touch medical waste, chemicals, unknown substances, batteries, sharp dangerous objects or other potentially hazardous waste. Report hazards to the barangay/city authorities or trained personnel.</p></div><p><strong>Supplies:</strong> {event.supplies}</p><p className="event-instructions"><strong>Participant arrangements:</strong> {event.participant_instructions}</p><p className="event-instructions"><strong>Safety:</strong> {event.safety_plan}</p><p className="event-instructions"><strong>Waste handover:</strong> {event.waste_handover_plan}</p></details></>}<div className="event-footer"><span className="event-host"><Icon name="users" size={17}/>{event.organizer}</span>{demo ? <small>Sample activity</small> : <EventJoin event={event} />}</div></article>)}</div>
          {!loading && !error && !visible.length && <div className="empty directory-empty"><Icon name="calendar" size={32}/><strong>No activities found.</strong><p>Try clearing the filters or check again later.</p></div>}
        </section>
        <section id="organizers" className="section organizer"><div className="organizer-intro"><p className="eyebrow">FOR INDIVIDUALS &amp; ORGANIZATIONS</p><h2>Organize with purpose.</h2><p>eClean helps individuals and organizations coordinate activities, recruit volunteers, communicate changes, record attendance and document results. It does not replace official waste collection, permits or emergency reporting.</p></div><div className="organizer-checklist"><h3>Organizer responsibilities</h3><ul>{["Confirm site permission and safety.","Arrange supplies, supervision and waste handover.","Arrange eligibility, first aid, consent and guardian requirements.","Keep event information and records accurate."].map(t=><li key={t}><Icon name="check" size={19}/>{t}</li>)}</ul></div></section>
        </div>
        <div hidden={!workspaceView}><Account /></div>
      </main>
      <footer className="site-footer"><div className="shell footer-layout"><div><a href="#main" className="brand"><span className="brand-mark"><Icon name="leaf"/></span>eClean</a><p>Academic development project · Iligan City</p></div><nav aria-label="Footer navigation"><a href="#events">Activities</a><a href="#organizers">Organizations</a><a href="#account">Workspace</a></nav></div></footer>
    </>
  )
}
