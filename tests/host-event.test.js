import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventSchedule, eventPayload, managedOrganizations, revisionDraft, eventFields } from '../src/host-event.js'
import { readinessChecks } from '../src/event-readiness.js'
import { parseParticipantInstructions } from '../src/participant-arrangements.js'
import { registrationRows } from '../src/host-records.js'

function formFor(category) {
  const form = new FormData()
  for (const [key] of eventFields) form.set(key, 'Fictional activity plans')
  for (const {name} of readinessChecks) form.set(name, 'on')
  for (const [key,value] of Object.entries({ permission: 'on', category, capacity: '5', host_type: 'individual',
    start: '2099-06-15T09:00', end: '2099-06-15T11:00' })) form.set(key, value)
  return form
}

test('Manila inputs reject calendar rollover, invalid periods and unchanged schedules', () => {
  const form = formFor('Cleanup drive')
  const current = eventSchedule(form)
  assert.equal(current.starts_at, '2099-06-15T01:00:00.000Z')
  assert.throws(() => eventSchedule(form, { ...current, lifecycle_status:'scheduled' }), /Change at least/)
  form.set('start', '2099-02-29T10:00')
  assert.throws(() => eventSchedule(form), /calendar/)
  form.set('start', form.get('end'))
  assert.throws(() => eventSchedule(form), /End time/)
  form.set('start', '2020-06-15T11:00')
  assert.throws(() => eventSchedule(form), /future/)
})

test('material arrangements follow category without requiring invented trash collection', () => {
  for (const [category, expected] of [['Cleanup drive', /collection service/], ['Tree planting', /seedling care/],
    ['Recycling campaign', /recyclables/], ['Other environmental activity', /whether waste collection/]]) {
    const form = formFor(category)
    const event = eventPayload(form, [])
    assert.match(event.waste_handover_plan, expected)
    assert.equal(event.organization_id, null)
    const revised = revisionDraft(event)
    assert.equal(revised.eligibility, form.get('eligibility'))
    assert.equal(revised.safety_plan, form.get('safety_plan'))
    assert.equal(revised.permission, undefined)
    assert.equal(revised.site_safety, undefined)
    assert.equal(revised.start, form.get('start'))
    form.delete('hazard_response')
    assert.throws(() => eventPayload(form, []), /safety/)
  }
})

test('legacy participant text is kept intact and invalid inputs cannot select a non-managed organization', () => {
  const raw = 'Bring gloves.\n\nPublic organizer contact point: reception.'
  assert.deepEqual(parseParticipantInstructions(raw), { instructions: raw })
  const orgs = ['owner','delegate','member','pending'].map(id => ({
    id, created_by: id === 'owner' || id === 'pending' ? 'me' : 'another', review_status: id === 'pending' ? 'pending' : 'approved'
  }))
  const eligible = managedOrganizations(orgs, [
    { user_id:'me', organization_id:'delegate', role:'organizer' },
    { user_id:'me', organization_id:'member', role:'member' }
  ], 'me')
  assert.deepEqual(eligible.map(o => o.id), ['owner','delegate'])
  const form = formFor('Tree planting')
  form.set('host_type','organization')
  form.set('org','member')
  assert.throws(() => eventPayload(form, eligible), /approved organization/)
  form.set('org','delegate')
  assert.equal(eventPayload(form, eligible).organization_id, 'delegate')
  form.set('title', '    ')
  assert.throws(() => eventPayload(form, eligible), /title/)
})

test('rosters use stable pages and do not truncate at the backend response limit', async () => {
  const rows = Array.from({ length: 1002 }, (_, id) => ({id}))
  const client = {
    from() { return this }, select() { return this }, eq() { return this }, order() { return this },
    range(first, last) { return {data:rows.slice(first,last + 1), count:rows.length} }
  }
  assert.deepEqual(await registrationRows(client, 'event'), rows)
})
