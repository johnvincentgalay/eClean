import { test } from 'node:test'
import assert from 'node:assert/strict'
import { recoveryCallback, recoveryDestination, passwordProblem } from '../src/recovery.js'

test('password resets allow the exact production and isolated origins only', () => {
  const site = 'https://eclean.johnvincent-galay.workers.dev'
  assert.equal(recoveryDestination(site), site + '/?reset=1')
  for (const other of [site+'.example.org',site+'/next','https://example.org','http://localhost:80']) {
    assert.equal(recoveryDestination(other), null)
  }
})

test('missing, incomplete, and failed callbacks cannot reset an existing session', () => {
  const app = 'http://127.0.0.1:4174/'
  assert.equal(recoveryCallback(app+'#account'), null)
  assert.equal(recoveryCallback(app+'#type=signup&access_token=a'), null)
  for (const url of ['?reset=1','#error_code=otp_expired','#type=recovery&access_token=x','?reset=1#type=signup&access_token=a&refresh_token=b']) {
    assert.equal(recoveryCallback(app+url).credentials, null)
  }
  assert.deepEqual(recoveryCallback(app+'?reset=1#type=recovery&access_token=a&refresh_token=b').credentials,
    {access_token:'a', refresh_token:'b'})
})

test('new passwords must meet the minimum and match exactly', () => {
  assert.match(passwordProblem('        ','        '), /8 characters/)
  assert.match(passwordProblem('something','Something'), /same password/)
  assert.equal(passwordProblem('different','different'),'')
})
