import { test } from 'node:test'
import assert from 'node:assert/strict'
import { activityGroup, canWithdraw, showRecord } from '../src/volunteer.js'

const now = Date.parse('2026-12-30T00:00:00+08:00')
const registration = (fields = {}, status = 'registered') => ({
  status,
  events: {
    review_status: 'approved', lifecycle_status: 'scheduled',
    starts_at: '2026-12-30T05:00:00+08:00', ends_at: '2026-12-30T07:00:00+08:00',
    ...fields
  }
})

test('withdrawal availability follows the exact start instant or cancellation', () => {
  const row = registration()
  assert.equal(activityGroup(row, now), 'Upcoming')
  assert.ok(canWithdraw(row, now))
  const start = Date.parse(row.events.starts_at)
  assert.equal(activityGroup(row, start), 'In progress')
  assert.equal(canWithdraw(row, start), false)
  const canceled = registration({ lifecycle_status: 'canceled' })
  assert.equal(activityGroup(canceled, start), 'Canceled')
  assert.ok(canWithdraw(canceled, start))
  const withdrawn = registration({ lifecycle_status: 'canceled' }, 'withdrawn')
  assert.equal(activityGroup(withdrawn, now), 'Withdrawn')
  assert.equal(canWithdraw(withdrawn, now), false)
})

test('pending and rejected schedules stay distinct from confirmed activities', () => {
  for (const review_status of ['pending', 'rejected']) {
    const row = registration({ review_status })
    assert.equal(activityGroup(row, now), 'Unconfirmed')
    assert.ok(canWithdraw(row, now))
    assert.equal(showRecord(row, now), false)
  }
  const missing = { status: 'registered', events: null }
  assert.equal(activityGroup(missing, now), 'Unconfirmed')
  assert.equal(canWithdraw(missing, now), false)
  assert.equal(showRecord(missing, now), false)
})

test('only registered volunteers see records for ended and completed activities', () => {
  const row = registration()
  const end = Date.parse(row.events.ends_at)
  assert.equal(showRecord(row, now), false)
  assert.equal(activityGroup(row, end), 'Ended')
  assert.ok(showRecord(row, end))
  assert.ok(showRecord(registration({ lifecycle_status: 'completed' }), end))
  assert.equal(showRecord(registration({ lifecycle_status: 'completed' }, 'withdrawn'), end), false)
  assert.equal(showRecord(registration({ lifecycle_status: 'canceled' }), end), false)
})
