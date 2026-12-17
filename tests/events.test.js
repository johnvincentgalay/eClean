import test from 'node:test'
import assert from 'node:assert/strict'
import { events, filterEvents } from '../src/events.js'

test('returns every example when no filter is set', () => assert.equal(filterEvents(events).length, events.length))
test('search ignores case and surrounding spaces', () => assert.deepEqual(filterEvents(events, ' SARAY ').map(e => e.id), ['saray-shoreline']))
test('category and search combine', () => assert.deepEqual(filterEvents(events, 'Iligan', 'Tree planting').map(e => e.id), ['tibanga-trees']))
test('empty results are supported', () => assert.deepEqual(filterEvents(events, 'nonexistent'), []))

test('directory covers the four activity types with six upcoming Manila dates', () => {
  assert.equal(new Set(events.map(e => e.id)).size, 6)
  assert.equal(new Set(events.map(e => e.category)).size, 4)
  for (const event of events) {
    assert.doesNotMatch(JSON.stringify(event), /demo|sample|fictional|example/i)
    assert.ok(Date.parse(event.starts_at) > Date.now())
    assert.ok(Date.parse(event.ends_at) > Date.parse(event.starts_at))
    assert.ok([0,6].includes(new Date(Date.parse(event.starts_at) + 8*3600000).getUTCDay()))
  }
})
