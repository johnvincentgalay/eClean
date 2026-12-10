import { useState } from 'react'
import Account from './Account.jsx'
import { EventJoin } from './Participation.jsx'
import { categories, filterEvents } from './events.js'
import { usePublicEvents } from './usePublicEvents.js'
import { displayManila } from './event-time.js'

export default function App() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All activities')
  const { items, demo, loading, error } = usePublicEvents()
  const visible = filterEvents(items, query, category)
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell nav"><a className="brand" href="#main"><span className="brand-mark" aria-hidden="true">e</span> eClean</a>
          <nav aria-label="Main navigation"><a href="#events">Explore events</a><a href="#organizers">For organizations</a><a href="#account">My account</a></nav>
        </div>
      </header>
      <main id="main" className="shell">
        <section className="hero">
          <div><p className="eyebrow">ILIGAN CITY · COMMUNITY ACTION</p><h1>Small actions.<br />Cleaner communities.</h1>
          <p className="intro">Find environmental activities and connect with organizations making a difference in our community.</p>
          <a href="#events" className="cta">Explore activities <span aria-hidden="true">→</span></a></div>
          <div className="hero-panel"><p className="eyebrow">HOW ECLEAN WORKS</p><ol><li>Organizations plan safe activities.</li><li>Administrators review event proposals.</li><li>Volunteers discover and join approved events.</li><li>Organizers document participation and outcomes.</li></ol></div>
        </section>
        {demo && <aside className="notice" aria-label="Prototype notice"><strong>Development preview</strong> · All activities below are fictional examples. Account features require a configured development database.</aside>}
        <section id="events" className="section">
          <div className="section-heading"><div><p className="eyebrow">GET INVOLVED</p><h2>Explore environmental activities</h2></div><span className="count" aria-live="polite">{visible.length} {demo ? 'example' : 'activity'}{visible.length === 1 ? '' : demo ? 's' : ' listings'}</span></div>
          <div className="filters"><label>Search activities<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by title or location" /></label>
          <label>Activity type<select value={category} onChange={e => setCategory(e.target.value)}>{['All activities', ...categories].map(value => <option key={value}>{value}</option>)}</select></label></div>
          {loading && <p role="status">Loading activities…</p>}{error && <p role="alert">{error}</p>}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">{visible.map(event => <article key={event.id} className="event-card"><span className="tag">{event.lifecycle_status === 'canceled' ? 'Canceled · ' : event.lifecycle_status === 'completed' ? 'Completed · ' : ''}{event.category}</span><h3>{event.title}</h3><p className="location">{event.location}</p><p>{event.description}</p>{!demo && <><p>{displayManila(event.starts_at)} – {displayManila(event.ends_at)} (Philippine time)</p><p>Capacity: {event.capacity}</p><details><summary>Activity details</summary><p><strong>Supplies:</strong> {event.supplies}</p><p><strong>Instructions:</strong> {event.participant_instructions}</p><p><strong>Safety:</strong> {event.safety_plan}</p><p><strong>Waste handover:</strong> {event.waste_handover_plan}</p></details></>}<div className="event-footer"><span>{event.organizer}</span>{demo ? <small>Sample activity</small> : <EventJoin event={event} />}</div></article>)}</div>
          {!loading && !error && !visible.length && <p className="empty">No activities match your search. Try a different activity type or keyword.</p>}
        </section>
        <Account />
        <section id="organizers" className="section organizer"><div><p className="eyebrow">FOR ORGANIZATIONS</p><h2>Organize with purpose.</h2><p>eClean is designed to help organizations coordinate activities, recruit volunteers, communicate changes, record attendance and document results.</p></div><div><h3>Organizer responsibilities</h3><ul><li>Confirm site permission and safety.</li><li>Arrange supplies, supervision and waste handover.</li><li>Handle participant privacy and consent.</li><li>Keep event information and records accurate.</li></ul></div></section>
      </main>
      <footer className="site-footer"><div className="shell">eClean · Academic development project · Iligan City</div></footer>
    </>
  )
}
