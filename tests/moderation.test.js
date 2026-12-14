import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eventConflict, reviewNote } from '../src/moderation.js'

test('an event creator or current organization manager must defer to another reviewer', () => {
  const managed = [{ id: 'my-org' }]
  const conflict = (creator_id, organization_id) => eventConflict({ creator_id, organization_id }, 'me', managed)
  assert.ok(conflict('me', null))
  assert.ok(conflict('me', 'former-org'))
  assert.ok(conflict('other', 'my-org'))
  assert.equal(conflict('other', null), false)
  assert.equal(conflict('other', 'other-org'), false)
})

test('a manual flag never substitutes for an actual rejection reason', () => {
  assert.throws(() => reviewNote('rejected', '  a  b\n', 'Duplicate'), /reason/)
  assert.throws(() => reviewNote('rejected', '', 'Potential hazard'), /reason/)
  assert.equal(reviewNote('rejected', '  Same site and issue. ', 'Duplicate'), '[Duplicate] Same site and issue.')
  assert.equal(reviewNote('approved', ''), '')
  assert.equal(reviewNote('approved', '  Reviewed. '), 'Reviewed.')
  assert.throws(() => reviewNote('rejected', 'a'.repeat(1000), 'Duplicate'), /1,000/)
})
