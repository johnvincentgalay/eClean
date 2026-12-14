import { useEffect, useRef, useState } from 'react'
import { categories, filterEvents } from './events.js'
import { activityStatus, filterActivityStatus } from './workspace-navigation.js'
import { usePublicEvents } from './usePublicEvents.js'
import { displayManila } from './event-time.js'
import { parseParticipantInstructions } from './participant-arrangements.js'
import { EventJoin } from './Participation.jsx'
import Icon from './Icon.jsx'

const icons = ['cleanup', 'tree', 'recycle', 'leaf']
const statuses = ['Upcoming', 'In progress', 'Completed', 'Ended', 'Canceled', 'All statuses']
const allTypes = 'All activities'

function ActivityTags({ event, status }) {
  const index = categories.indexOf(event.category)
  return <div className="event-tags">
    <span className={'tag type-' + index}><Icon name={icons[index]} size={17}/>{event.category}</span>
    <span className={'status-tag status-' + status.toLowerCase().replaceAll(' ', '-')}>{status}</span>
  </div>
}

function EventFacts({ event, status, full = false }) {
  return <dl className={full ? 'event-facts full-facts' : 'event-facts'}>
    <div><dt><Icon name="calendar" size={18}/><span className={full ? 'fact-label' : 'sr-only'}>Schedule</span></dt>
      <dd><time dateTime={event.starts_at}>{displayManila(event.starts_at)}</time>
        {full && <> to <time dateTime={event.ends_at}>{displayManila(event.ends_at)}</time></>} · PHT</dd></div>
    <div><dt><Icon name="pin" size={18}/><span className={full ? 'fact-label' : 'sr-only'}>Meeting point</span></dt><dd>{event.location}</dd></div>
    <div><dt><Icon name="users" size={18}/><span className={full ? 'fact-label' : 'sr-only'}>Host</span></dt><dd>{event.organizer}</dd></div>
    <div><dt><Icon name="person" size={18}/><span className={full ? 'fact-label' : 'sr-only'}>Capacity</span></dt><dd>
      {event.capacity} {event.capacity === 1 ? 'volunteer' : 'volunteers'}
      {status === 'Upcoming' && <strong>{event.remaining == null ? ' · Subject to availability'
        : event.remaining === 0 ? ' · Full' : ' · ' + event.remaining + (event.remaining === 1 ? ' place left' : ' places left')}</strong>}
      {!['Upcoming', 'Sample'].includes(status) && ' · Registration closed'}
    </dd></div>
  </dl>
}

function EventCard({ event, status, home }) {
  const Title = home ? 'h3' : 'h2'
  return <article className="event-card">
    <ActivityTags event={event} status={status}/>
    <Title>{event.title}</Title>
    <EventFacts event={event} status={status}/>
    <a className="event-link" href={'#activity/' + event.id}>
      View details<span className="sr-only"> for {event.title}</span><Icon name="arrow" size={18}/>
    </a>
  </article>
}

function ActivityDetails({ event, demo, user, ready, remember, status }) {
  const info = parseParticipantInstructions(event.participant_instructions)
  return <article className="activity-details">
    <ActivityTags event={event} status={status}/>
    <h1>{event.title}</h1>
    <div className="details-columns">
      <aside className="work-card registration-card" aria-label="Participation">
        <h2>Schedule and meeting point</h2>
        <EventFacts event={event} status={status} full/>
        <p className="field-help">Philippine time (UTC+8)</p>
        <div className="join-panel">
          {demo ? <p className="notice">This is a fictional example. Registration is unavailable.</p> : <>
            {status === 'Upcoming' && <p>Check the safety plan before joining. Registration is automatic while spaces remain. No organization membership is required.</p>}
            <EventJoin key={user?.id || 'guest'} {...{ event, user, ready, remember, status }}/>
          </>}
        </div>
      </aside>
      <div className="activity-description">
        <section className="work-card">
          <h2><Icon name="users" size={20}/>Before you join</h2>
          <p>{event.description}</p>
          {info.eligibility && <p><strong>Eligibility and guardian arrangements</strong>{info.eligibility}</p>}
          <p><strong>Supplies and equipment</strong>{event.supplies}</p>
          <p><strong>What to bring and do</strong>{info.instructions}</p>
          {info.contact && <p><strong>Organizer contact</strong>{info.contact}</p>}
          {info.access && <p><strong>Accessibility and offline registration</strong>{info.access}</p>}
        </section>
        <section className="safety-note">
          <h2><Icon name="shield"/>Safety on site</h2>
          <p>Stay on permitted, stable ground. Keep out of waterways, drains and floodwater. Leave sharp, medical, chemical or unknown waste untouched and refer hazards to trained personnel or local authorities.</p>
          {info.first_aid && <p><strong>First aid and supervision</strong>{info.first_aid}</p>}
          <p>{event.safety_plan?.split('\n\nOrganizer readiness confirmations: ')[0]}</p>
        </section>
        <details className="work-card">
          <summary>Safety plan and {event.category === categories[0] ? 'waste handover' : 'materials and site care'}</summary>
          <p>{event.safety_plan}</p><p>{event.waste_handover_plan}</p>
        </details>
      </div>
    </div>
  </article>
}

export default function Directory({ home, id, filters, setFilters, user, ready, remember }) {
  const { items, demo, loading, error, refresh } = usePublicEvents()
  const search = useRef(null)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])
  const { category, query, status } = filters
  const visible = filterActivityStatus(filterEvents(items, query, category), demo ? 'All statuses' : status, now)
  const change = patch => setFilters(previous => ({ ...previous, ...patch }))
  const failure = error && <div className="work-message" role="alert">{error} <button className="secondary-btn" onClick={refresh}>Retry</button></div>
  const wait = <p role="status" className="notice">Loading activities…</p>
  if (id != null) {
    const event = items.find(row => row.id === id)
    return <>
      <a className="back-link" href="#events"><Icon name="back" size={18}/>Back to activities</a>
      {failure || (event ? <ActivityDetails key={id} {...{ event, demo, user, ready, remember }} status={demo ? 'Sample' : activityStatus(event, now)}/>
        : loading ? wait : <div className="empty"><h1>Activity unavailable</h1><p>It may be awaiting review or the link may be incorrect.</p></div>)}
    </>
  }

  const Heading = home ? 'h2' : 'h1'
  function reset() {
    setFilters({ category: allTypes, query: '', status: 'Upcoming' })
    search.current.focus()
  }
  return <section className="directory" aria-labelledby="directory-title">
    <div className="section-heading">
      <Heading id="directory-title">Explore activities</Heading>
      {demo ? <p className="demo-note" role="note" aria-label="Prototype notice">Preview · All activities are fictional examples</p>
        : <button className="secondary-btn" disabled={loading} onClick={refresh}><Icon name="refresh" size={16}/>Refresh</button>}
    </div>
    <div className="directory-tools" role="search" aria-label="Activity filters">
      <div className="directory-toolbar">
        <label className="search-field">
          <span className={home ? 'sr-only' : ''}>Search activities</span>
          <span className="search-wrap">
            <Icon name="search" size={19}/>
            <input ref={search} type="search" value={query} placeholder="Activity, place or host" onChange={e => change({ query: e.target.value })}/>
          </span>
        </label>
        {!home && <label className="type-field">Activity type
          <select value={category} onChange={e => change({ category: e.target.value })}>
            {[allTypes, ...categories].map(type => <option key={type} value={type}>{type === categories[3] ? 'Other activities' : type}</option>)}
          </select>
        </label>}
        {!demo && <label><span className={home ? 'sr-only' : ''}>Activity status</span>
          <select value={status} onChange={e => change({ status: e.target.value })}>
            {statuses.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>}
      </div>
      <div className="category-actions">
        {home && <div className="type-options" role="group" aria-label="Filter by activity type">
          {categories.map((type, i) => <button key={type} aria-pressed={category === type}
            onClick={() => change({ category: category === type ? allTypes : type })}>
            <Icon name={icons[i]} size={18}/>{i === 3 ? 'Other activities' : type}
            {category === type && <Icon name="check" size={16}/>}
          </button>)}
        </div>}
        <div className="filter-summary">
          <span className="count" role="status">{!loading && !error && visible.length + (visible.length === 1 ? ' activity' : ' activities')}</span>
          <button className="text-btn" onClick={reset} disabled={!query && category === allTypes && status === 'Upcoming'}>Clear filters</button>
        </div>
      </div>
    </div>
    {failure || (loading && !items.length ? wait : visible.length
      ? <div className="event-grid">{visible.map(event => <EventCard home={home} key={event.id} event={event} status={demo ? 'Sample' : activityStatus(event, now)}/>)}</div>
      : <div className="empty">
        <Icon name="calendar" size={30}/><strong>No activities found.</strong>
        {(category !== allTypes || query) ? <><p>Try a different activity, host or place.</p><button className="secondary-btn" onClick={reset}>Show upcoming activities</button></> : status === 'Upcoming'
          ? <><p>There are no upcoming activities to join right now.</p><button className="secondary-btn" onClick={() => change({ status: 'All statuses' })}>Browse all dates</button></>
          : <p>Try another status or check back later.</p>}
      </div>)}
  </section>
}
