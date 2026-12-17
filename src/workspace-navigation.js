export const workspaceSections = [
  { id: 'workspace-overview', icon: 'grid', label: 'Overview' },
  { id: 'participation', icon: 'calendar', label: 'My activities' },
  { id: 'event-workspace', icon: 'leaf', label: 'Manage events' },
  { id: 'organizations-workspace', icon: 'users', label: 'Organizations' },
  { id: 'location-suggestions', icon: 'pin', label: 'Location suggestions' },
  { id: 'profile-workspace', icon: 'person', label: 'My profile' },
  { id: 'admin-workspace', icon: 'shield', label: 'Administration' }
]

export function isWorkspace(hash) {
  return ['#account', '#signup', '#forgot-password', '#event-create'].includes(hash) ||
    workspaceSections.some(section => hash === '#' + section.id)
}

export function availableSections({ admin = false } = {}) {
  return workspaceSections.filter(section => section.id !== 'admin-workspace' || admin)
}

export function resolveSection(hash, sections) {
  const id = hash === '#event-create' ? 'event-workspace' : String(hash || '').replace(/^#/, '')
  return sections.some(section => section.id === id) ? id : 'workspace-overview'
}

export function activityStatus(event, now = Date.now()) {
  if (event.lifecycle_status === 'canceled') return 'Canceled'
  if (event.lifecycle_status === 'completed') return 'Completed'
  if (!event.starts_at) return 'Unavailable'
  if (![event.starts_at, event.ends_at].every(value => Number.isFinite(Date.parse(value)))) return 'Unavailable'
  if (Date.parse(event.ends_at) <= now) return 'Ended'
  if (Date.parse(event.starts_at) <= now) return 'In progress'
  return 'Upcoming'
}

export function filterActivityStatus(items, status, now = Date.now()) {
  return status === 'All statuses' ? items : items.filter(event => activityStatus(event, now) === status)
}
