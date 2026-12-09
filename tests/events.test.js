import test from 'node:test'
import assert from 'node:assert/strict'
import { events, filterEvents } from '../src/events.js'

test('returns every example when no filter is set', () => assert.equal(filterEvents(events).length, events.length))
test('search ignores case and surrounding spaces', () => assert.deepEqual(filterEvents(events, ' SARAY ').map(e => e.id), ['demo-coast']))
test('category and search combine', () => assert.deepEqual(filterEvents(events, 'Iligan', 'Tree planting').map(e => e.id), ['demo-trees']))
test('empty results are supported', () => assert.deepEqual(filterEvents(events, 'nonexistent'), []))
