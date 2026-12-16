// A limited view of existing, RLS-scoped records. No second notification store.
// Show one current state per topic, with the full thread in its own workspace.
const labels = {
  approved:'Approved', rejected:'Changes requested', rescheduled:'New schedule awaiting review',
  canceled:'Canceled', completed:'Completed'
}

export function recentUpdates({ registrations, changes, announcements, organizations }) {
  const result = new Map()
  const mine = new Map(registrations.map(row => [row.event_id, row]))
  function add(topic, title, label, time, href) {
    if (!title || !label || !Number.isFinite(Date.parse(time))) return
    const previous = result.get(topic)
    if (!previous || Date.parse(previous.time) < Date.parse(time)) {
      result.set(topic, { id:topic + ':' + label + ':' + time, title, label, time, href })
    }
  }
  for (const org of organizations) {
    add('group-' + org.id, org.name, labels[org.review_status], org.created_at, '#organizations-workspace')
  }
  for (const r of registrations) {
    if (!r.events) continue
    add('join-' + r.id, r.events.title, r.status === 'withdrawn' ? 'Registration withdrawn' : 'Registered',
      r.updated_at, '#participation')
    if (r.status === 'registered' && r.attendance) {
      add('attendance-' + r.id, r.events.title, 'Attendance recorded', r.attendance.recorded_at, '#participation')
    }
  }
  for (const c of changes) {
    const r = mine.get(c.event_id)
    if (r && (r.status !== 'registered' || Date.parse(c.created_at) < Date.parse(r.updated_at))) continue
    add('event-' + c.event_id, c.events?.title, labels[c.update_type], c.created_at,
      r ? '#participation' : '#event-workspace')
  }
  for (const a of announcements) {
    const r = mine.get(a.event_id)
    if (r?.status === 'registered' && r.events) {
      add('post-' + a.event_id, r.events.title, 'Organizer announcement', a.created_at, '#participation')
    }
  }
  return [...result.values()].sort((a,b) => Date.parse(b.time)-Date.parse(a.time)).slice(0,10)
}
