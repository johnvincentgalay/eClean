import { useState } from 'react'
import Account from './Account.jsx'
import { EventJoin } from './Participation.jsx'
import { categories, filterEvents } from './events.js'
import { usePublicEvents } from './usePublicEvents.js'
import { displayManila } from './event-time.js'
import { activityStatus, filterActivityStatus } from './workspace-navigation.js'

export default function App() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All activities')
  const [status,setStatus]=useState('All statuses')
  const { items, demo, loading, error, refresh } = usePublicEvents()
  const visible = filterActivityStatus(filterEvents(items, query, category),demo?'All statuses':status)
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell nav"><a className="brand" href="#main" aria-label="eClean home"><span className="brand-mark" aria-hidden="true">e</span> eClean</a>
          <nav aria-label="Main navigation"><a href="#events">Explore events</a><a href="#organizers">For organizations</a><a className="nav-account" href="#account">My workspace</a></nav>
        </div>
      </header>
      <main id="main" className="shell">
        <section className="hero">
          <div><p className="eyebrow">ILIGAN CITY · COMMUNITY ACTION</p><h1>Small actions.<br />Cleaner communities.</h1>
          <p className="intro">Find environmental activities and connect with organizations making a difference in our community.</p>
          <div className="hero-actions"><a href="#events" className="cta">Explore activities <span aria-hidden="true">→</span></a><a href="#account" className="hero-secondary">My workspace</a></div></div>
          <div className="hero-panel"><p className="eyebrow">HOW ECLEAN WORKS</p><ol><li>Organizations plan safe activities.</li><li>Administrators review event proposals.</li><li>Volunteers discover and join approved events.</li><li>Organizers document participation and outcomes.</li></ol></div>
        </section>
        {demo && <aside className="notice" aria-label="Prototype notice"><strong>Development preview</strong> · All activities below are fictional examples. Account features require a configured development database.</aside>}
        <section id="events" className="section">
          <div className="section-heading"><div><p className="eyebrow">GET INVOLVED</p><h2>Explore environmental activities</h2></div><span className="count" aria-live="polite">{visible.length} {demo ? (visible.length===1?'example':'examples') : (visible.length===1?'activity':'activities')}</span></div>
          <div className="filters"><label>Search activities<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by title or location" /></label>
          <label>Activity type<select value={category} onChange={e => setCategory(e.target.value)}>{['All activities', ...categories].map(value => <option key={value}>{value}</option>)}</select></label>{!demo&&<label>Activity status<select value={status} onChange={e=>setStatus(e.target.value)}>{['All statuses','Upcoming','In progress','Ended','Completed','Canceled'].map(value=><option key={value}>{value}</option>)}</select></label>}</div>
          <div className="directory-actions"><button className="secondary-btn" onClick={()=>{setQuery('');setCategory('All activities');setStatus('All statuses')}}>Clear filters</button>{!demo&&<button className="secondary-btn" onClick={refresh} disabled={loading}>Refresh activities</button>}</div>
          {loading && <p className="empty" role="status">Loading activities…</p>}{error && <p className="work-message" role="alert">{error} <button className="secondary-btn" onClick={refresh}>Retry</button></p>}
          <div className="event-grid">{visible.map(event => <article key={event.id} className="event-card"><div className="event-tags"><span className="tag">{event.category}</span><span className={'status-tag status-'+activityStatus(event).toLowerCase().replaceAll(' ','-')}>{activityStatus(event)}</span></div><h3>{event.title}</h3><p className="location">{event.location}</p><p>{event.description}</p>{!demo && <><dl className="event-facts"><div><dt>Start</dt><dd>{displayManila(event.starts_at)}</dd></div><div><dt>End</dt><dd>{displayManila(event.ends_at)}</dd></div><div><dt>Capacity</dt><dd>{event.capacity} volunteers</dd></div></dl><small>Philippine time (UTC+8)</small><details><summary>Activity details</summary><p><strong>Supplies:</strong> {event.supplies}</p><p><strong>Instructions:</strong> {event.participant_instructions}</p><p><strong>Safety:</strong> {event.safety_plan}</p><p><strong>Waste handover:</strong> {event.waste_handover_plan}</p></details></>}<div className="event-footer"><span>{event.organizer}</span>{demo ? <small>Sample activity</small> : <EventJoin event={event} />}</div></article>)}</div>
          {!loading && !error && !visible.length && <p className="empty">No activities found. Try clearing the filters or check again later.</p>}
        </section>
        <Account />
        <section id="organizers" className="section organizer"><div><p className="eyebrow">FOR ORGANIZATIONS</p><h2>Organize with purpose.</h2><p>eClean is designed to help organizations coordinate activities, recruit volunteers, communicate changes, record attendance and document results.</p></div><div><h3>Organizer responsibilities</h3><ul><li>Confirm site permission and safety.</li><li>Arrange supplies, supervision and waste handover.</li><li>Handle participant privacy and consent.</li><li>Keep event information and records accurate.</li></ul></div></section>
      </main>
      <footer className="site-footer"><div className="shell">eClean · Academic development project · Iligan City</div></footer>
    </>
  )
}
