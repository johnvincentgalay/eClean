import test from 'node:test'
import assert from 'node:assert/strict'
import {manilaInstant,displayManila} from '../src/event-time.js'
test('Manila date input is converted to UTC independent of system timezone',()=>assert.equal(manilaInstant('2027-01-10T08:00'),'2027-01-10T00:00:00.000Z'))
test('reject invalid form value',()=>assert.throws(()=>manilaInstant('not a date')))
test('display uses Manila time',()=>assert.match(displayManila('2027-01-10T00:00:00Z'),/8:00/))
