import test from 'node:test'
import assert from 'node:assert/strict'
import { authMessage, validateMember, workspaceMessage } from '../src/account-helpers.js'

const owner = 'abcdef00-0000-0000-0000-000000000001'
const person = 'abcdef00-0000-0000-0000-000000000002'

function add(member, role = 'member', { consent = true, members = [] } = {}) {
  const form = new FormData()
  form.set('member', member)
  form.set('role', role)
  if (consent) form.set('consent', 'on')
  return validateMember(form, owner, members)
}

test('consenting member and organizer IDs are normalized before submission', () => {
  for (const role of ['member', 'organizer']) {
    assert.deepEqual(add(' ' + person.toUpperCase() + ' ', role), { user_id: person, role })
  }
})

test('invalid, self and duplicate memberships fail before submission', () => {
  assert.match(add('missing').error, /account ID/)
  assert.match(add(owner.toUpperCase()).error, /owner/)
  assert.match(add(person, 'member', { members: [{ user_id: person }] }).error, /already a member/)
})

test('no client role beyond member or organizer and no implicit consent', () => {
  assert.match(add(person, 'admin').error, /role/)
  assert.match(add(person, 'organizer', { consent: false }).error, /agree/)
})

test('auth messages avoid account enumeration and support recovery after errors', () => {
  assert.equal(authMessage({ code: 'user_not_found' }), authMessage({ code: 'invalid_credentials' }))
  assert.match(authMessage({ code: 'email_not_confirmed' }), /Confirm your email/)
  assert.match(authMessage({ status: 429 }), /Wait/)
  assert.match(authMessage({ code: 'weak_password' }), /password/)
  assert.match(workspaceMessage({ code: '42501' }), /access/)
  assert.match(workspaceMessage({ code: 'PGRST303' }), /Sign in/)
  for (const message of [authMessage, workspaceMessage]) {
    assert.doesNotMatch(message({ message: 'internal ' + person }), /internal|abcdef00/)
  }
})
