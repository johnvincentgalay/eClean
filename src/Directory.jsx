import { useEffect, useState } from 'react'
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
  return <dl className="event-facts">
    <div><dt><Icon name="calendar" size={18}/><span className="sr-only">Schedule</span></dt>
      <dd>{displayManila(event.starts_at)}{full && <> to {displayManila(event.ends_at)}</>} · PHT</dd></div>
    <div><dt><Icon name="pin" size={18}/><span className="sr-only">Meeting point</span></dt><dd>{event.location}</dd></div>
    <div><dt><Icon name="users" size={18}/><span className="sr-only">Host</span></dt><dd>{event.organizer}</dd></div>
    <div><dt><Icon name="person" size={18}/><span className="sr-only">Capacity</span></dt><dd>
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
      <div className="activity-description">
        <p>{event.description}</p>
        <h2>Before you join</h2>
        {info.eligibility && <p><strong>Eligibility and guardian arrangements</strong>{info.eligibility}</p>}
        <p><strong>Supplies and equipment</strong>{event.supplies}</p>
        <p><strong>What to bring and do</strong>{info.instructions}</p>
        {info.contact && <p><strong>Organizer contact</strong>{info.contact}</p>}
        {info.access && <p><strong>Accessibility and offline registration</strong>{info.access}</p>}
        <section className="safety-note">
          <h2><Icon name="shield"/>Safety on site</h2>
          <p>Stay on permitted, stable ground. Keep out of waterways, drains and floodwater. Leave sharp, medical, chemical or unknown waste untouched and refer hazards to trained personnel or local authorities.</p>
          {info.first_aid && <p><strong>First aid and supervision</strong>{info.first_aid}</p>}
          <p>{event.safety_plan?.split('\n\nOrganizer readiness confirmations: ')[0]}</p>
        </section>
        <details>
          <summary>Safety plan and {event.category === categories[0] ? 'waste handover' : 'materials and site care'}</summary>
          <p>{event.safety_plan}</p><p>{event.waste_handover_plan}</p>
        </details>
      </div>
      <aside className="work-card registration-card" aria-label="Participation">
        <h2>Schedule and meeting point</h2>
        <EventFacts event={event} status={status} full/>
        <p className="field-help">Times are in the Philippines (UTC+8).</p>
        {demo ? <p className="notice">This is a fictional example. Registration is unavailable.</p> : <>
          {status === 'Upcoming' && <p>Registration is automatic while spaces remain. No organization membership is required.</p>}
          <EventJoin key={user?.id || 'guest'} {...{ event, user, ready, remember, status }}/>
        </>}
      </aside>
    </div>
  </article>
}

export default function Directory({ home, id, filters, setFilters, user, ready, remember }) {
  const { items, demo, loading, error, refresh } = usePublicEvents()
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
  const reset = () => setFilters({ category: allTypes, query: '', status: 'Upcoming' })
  return <section className="directory" aria-labelledby="directory-title">
    <div className="section-heading">
      <Heading id="directory-title">Explore activities</Heading>
      {demo ? <p className="demo-note" aria-label="Prototype notice">Preview · All activities are fictional examples</p>
        : <button className="secondary-btn" disabled={loading} onClick={refresh}><Icon name="refresh" size={16}/>Refresh</button>}
    </div>
    <div className="directory-toolbar">
      <label className="search-wrap"><span className="sr-only">Search activities</span><Icon name="search" size={19}/>
        <input type="search" value={query} placeholder="Activity, place or host" onChange={e => change({ query: e.target.value })}/>
      </label>
      {!home && <label><span className="sr-only">Activity type</span>
        <select value={category} onChange={e => change({ category: e.target.value })}>
          {[allTypes, ...categories].map(type => <option key={type}>{type}</option>)}
        </select>
      </label>}
      {!demo && <label><span className="sr-only">Activity status</span>
        <select value={status} onChange={e => change({ status: e.target.value })}>
          {statuses.map(value => <option key={value}>{value}</option>)}
        </select>
      </label>}
      <button className="text-btn" onClick={reset}>Clear filters</button>
    </div>
    <div className="category-actions">
      {home && categories.map((type, i) => <button key={type} aria-pressed={category === type}
        onClick={() => change({ category: category === type ? allTypes : type })}>
        <Icon name={icons[i]} size={17}/>{i === 3 ? 'Other activities' : type}
      </button>)}
      <span className="count" role="status">{!loading && !error && visible.length + (visible.length === 1 ? ' activity' : ' activities')}</span>
    </div>
    {failure || (loading && !items.length ? wait : visible.length
      ? <div className="event-grid">{visible.map(event => <EventCard home={home} key={event.id} event={event} status={demo ? 'Sample' : activityStatus(event, now)}/>)}</div>
      : <div className="empty">
        <Icon name="calendar" size={30}/><strong>No activities found.</strong>
        {(category !== allTypes || query) ? <p>Try another search or clear the filters.</p> : status === 'Upcoming'
          ? <><p>There are no upcoming activities to join right now.</p><button className="secondary-btn" onClick={() => change({ status: 'All statuses' })}>Browse all dates</button></>
          : <p>Try another status or check back later.</p>}
      </div>)}
  </section>
}
