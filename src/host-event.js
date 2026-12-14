import { manilaInstant } from './event-time.js'
import { categories } from './events.js'
import { buildEventReadiness, readinessChecks } from './event-readiness.js'
import { participantFields, participantInstructions, parseParticipantInstructions } from './participant-arrangements.js'

export function managedOrganizations(organizations, memberships, userId) {
  const roles = new Set(memberships
    .filter(member => member.user_id === userId && member.role === 'organizer')
    .map(member => member.organization_id))
  return organizations.filter(org => org.review_status === 'approved' &&
    (org.created_by === userId || roles.has(org.id)))
}

export function clearEventDraft(userId) {
  try {
    sessionStorage.removeItem('eclean:event-draft:' + userId)
  } catch {
    // Session storage can be unavailable in privacy modes.
  }
}

export const eventFields = [
  ['title', 'Event title', 3, 150],
  ['description', 'Description and purpose', 10, 2000],
  ['location', 'Public meeting location', 3, 250],
  ['supplies', 'Supplies provided and what to bring', 3, 1500],
  ['participant_instructions', 'Participant instructions', 3, 450],
  ...participantFields,
  ['safety_plan', 'Public safety arrangements', 10, 800],
  ['waste_handover_plan', 'Materials and site care', 3, 1200]
]

// Store public-facing text locally for this tab. Never restore declarations
// of consent or safety automatically, even when resubmitting a previous event.
const draftKeys = ['host_type', 'org', 'category', 'start', 'end', 'capacity', ...eventFields.map(([key]) => key)]

function draftFields(values) {
  return Object.fromEntries(draftKeys.filter(key => typeof values?.[key] === 'string')
    .map(key => [key, values[key]]))
}

export function readEventDraft(userId) {
  try {
    return draftFields(JSON.parse(sessionStorage.getItem('eclean:event-draft:' + userId)))
  } catch {
    return {}
  }
}

export function saveEventDraft(userId, values) {
  try {
    sessionStorage.setItem('eclean:event-draft:' + userId, JSON.stringify(draftFields(values)))
    return true
  } catch {
    return false
  }
}

export function revisionDraft(event) {
  const { instructions, ...arrangements } = parseParticipantInstructions(event.participant_instructions)
  return draftFields({
    ...event, ...arrangements,
    participant_instructions: instructions,
    safety_plan: event.safety_plan.split('\n\nOrganizer readiness confirmations: ')[0],
    waste_handover_plan: event.waste_handover_plan.split('\n\nOrganizer confirmation: ')[0],
    host_type: event.organization_id ? 'organization' : 'individual',
    org: event.organization_id,
    capacity: String(event.capacity),
    start: manilaInput(event.starts_at),
    end: manilaInput(event.ends_at)
  })
}

// Inputs are local wall times in the Philippines (UTC+8), even when the
// organizer's device uses a different time zone.
export function manilaInput(instant) {
  return new Date(new Date(instant).getTime() + 8 * 3600000).toISOString().slice(0, 16)
}

export function eventSchedule(form, current = null, now = Date.now()) {
  const starts_at = manilaInstant(form.get('start'))
  const ends_at = manilaInstant(form.get('end'))
  if (manilaInput(starts_at) !== form.get('start') || manilaInput(ends_at) !== form.get('end')) {
    throw new Error('Enter valid calendar dates.')
  }
  if (current && (current.lifecycle_status !== 'scheduled' || Date.parse(current.starts_at) <= now)) {
    throw new Error('Only upcoming events can be rescheduled.')
  }
  if (Date.parse(starts_at) <= now) throw new Error('Choose a future start time in the Philippines.')
  if (ends_at <= starts_at) throw new Error('End time must be after start time.')
  if (current && Date.parse(starts_at) === Date.parse(current.starts_at) && Date.parse(ends_at) === Date.parse(current.ends_at)) {
    throw new Error('Change at least one date or time before requesting a new review.')
  }
  return { starts_at, ends_at }
}

export function eventPayload(form, eligible) {
  const host = form.get('host_type')
  if (!['individual', 'organization'].includes(host)) throw new Error('Choose an event host.')
  const organization_id = host === 'organization' ? form.get('org') : null
  if (host === 'organization' && !eligible.some(org => org.id === organization_id)) {
    throw new Error('Choose an approved organization you manage.')
  }
  const category = form.get('category')
  if (!categories.includes(category)) throw new Error('Choose an activity type.')
  const capacity = Number(form.get('capacity'))
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000) {
    throw new Error('Enter a whole number of volunteers from 1 to 10,000.')
  }
  const schedule = eventSchedule(form)
  const values = {}
  for (const [key, label, min, max] of eventFields) {
    const value = String(form.get(key) ?? '').trim()
    if (value.length < min || value.length > max) throw new Error('Enter ' + label.toLowerCase() + ' (' + min + '–' + max + ' characters).')
    if (!participantFields.some(([name]) => name === key)) values[key] = value
  }
  values.participant_instructions = participantInstructions(form, values.participant_instructions)
  const readiness = buildEventReadiness({
    category,
    permissionConfirmed: form.has('permission'),
    checks: Object.fromEntries(readinessChecks.map(check => [check.name, form.has(check.name)])),
    safetyPlan: values.safety_plan,
    wasteHandoverPlan: values.waste_handover_plan
  })
  return { ...values, ...readiness, ...schedule, organization_id, category, capacity }
}
