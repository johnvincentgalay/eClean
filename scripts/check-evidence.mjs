// Destructive only to a fresh, explicitly named local demonstration fixture.
// See docs/private-media.md. Never pass hosted access tokens to this script.
import assert from 'node:assert/strict'
import { createClient } from '@supabase/supabase-js'
import { evidenceBucket, evidenceLimit, photoPath, validatePhoto } from '../src/event-media.js'

const { ECLEAN_MEDIA_EVENT: eventId, ECLEAN_MEDIA_PUBLIC_KEY: key, ECLEAN_MEDIA_PORT: port } = process.env
if (!/^\d{1,5}$/.test(port) || !/^sb_publishable_[\w-]+$/.test(key)) {
  throw new Error('Specify a loopback Supabase port and its local publishable key.')
}
const base = 'http://127.0.0.1:' + port
const before = photoPath(eventId, 'before')
const after = photoPath(eventId, 'after')
const source = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const file = await validatePhoto(new Blob([source], { type: 'image/png' }))
const options = { upsert: false, contentType: file.type, cacheControl: '0' }

function client(role) {
  const token = role ? process.env['ECLEAN_MEDIA_' + role + '_TOKEN'] : null
  if (role && !token) throw new Error('Missing local test token for ' + role)
  return createClient(base, key, {
    accessToken: async () => token,
    global: { fetch: (url, init) => fetch(url, { ...init, redirect: 'error' }) }
  })
}

function ok({ error, data }) {
  if (error) throw new Error('Unexpected API error. Check the disposable fixture and session roles.')
  return data
}

function denied({ error }) {
  assert(error && [400, 401, 403, 404, 409, 413, 415].includes(Number(error.status ?? error.statusCode)), 'Expected an API refusal')
}

async function checkBytes(bucket) {
  const blob = await validatePhoto(ok(await bucket.download(before)))
  assert.deepEqual(Buffer.from(await blob.arrayBuffer()), source)
}

const owner = client('HOST')
const member = client('PARTICIPANT')
const stranger = client('OTHER')
const [host, participant, unrelated, anonymous] = [owner, member, stranger, client(null)]
  .map(api => api.storage.from(evidenceBucket))

const event = ok(await owner.from('events').select('title,ends_at,review_status,lifecycle_status').eq('id', eventId).single())
assert.equal(event.title, 'Demonstration storage test')
assert(event.review_status === 'approved' && event.lifecycle_status === 'scheduled' && Date.parse(event.ends_at) < Date.now())
const active = api => api.from('event_registrations').select('id').eq('event_id', eventId).eq('status', 'registered')
const registration = ok(await active(owner).single())
assert.equal(ok(await active(member).single()).id, registration.id)
assert.equal(ok(await active(stranger)).length, 0)
assert.equal(ok(await host.list(eventId)).length, 0)
console.log('Confirmed disposable local event, empty draft slots and three session roles.')

denied(await host.upload(before, new Blob(['wrong type'], { type: 'text/plain' }), { contentType: 'text/plain' }))
denied(await host.upload(before, new Blob([new Uint8Array(evidenceLimit + 1)], { type: file.type }), options))
denied(await participant.upload(before, file, options))
denied(await host.upload(eventId + '/other', file, options))
ok(await host.upload(before, file, options))
await checkBytes(host)
denied(await host.update(before, file, options))
for (const bucket of [participant, unrelated, anonymous]) {
  denied(await bucket.download(before))
  const removal = await bucket.remove([before])
  if (removal.error) denied(removal)
  else assert.equal(removal.data.length, 0)
}
ok(await host.upload(after, file, options))
assert.equal(ok(await host.remove([after])).length, 1)
denied(await host.download(after))
await checkBytes(host)
console.log('Verified upload limits, draft privacy, host deletion and matching download bytes.')

ok(await owner.rpc('record_event_attendance', { p_registration: registration.id, p_status: 'present', p_minutes: null }))
const args = {
  p_event: eventId, p_summary: 'Demonstration storage test', p_before: null,
  p_after: 'https://example.org/after.jpg', p_issue_certificates: false
}
const refusal = await owner.rpc('finalize_event_with_options', { ...args, p_consent: false })
assert.match(refusal.error?.message ?? '', /consent/i)
ok(await owner.rpc('finalize_event_with_options', { ...args, p_consent: true }))
const report = ok(await member.from('event_outcomes').select('before_photo_path,after_photo_url').eq('event_id', eventId).single())
assert.equal(report.before_photo_path, before)
assert.equal(report.after_photo_url, args.p_after)
await checkBytes(participant)
await checkBytes(host)
for (const bucket of [unrelated, anonymous]) denied(await bucket.download(before))
denied(await host.upload(after, file, options))
const removal = await host.remove([before])
if (removal.error) denied(removal)
else assert.equal(removal.data.length, 0)
await checkBytes(participant)
console.log('Verified required consent, mixed evidence, participant reads and final lock.')

// Optional Candidate 12 check on the same disposable loopback stack.
// Use a separate administrator session for the pending suggestion only.
if (process.env.ECLEAN_MEDIA_REVIEWER_TOKEN) {
  const reviewer = client('REVIEWER')
  const suggestion = ok(await member.from('location_suggestions').insert({
    location: 'Demo community garden', category: 'Cleanup drive', description: 'Fictional site for a private evidence test.'
  }).select('id').single())
  const site = suggestion.id + '/site'
  const [author, moderator, other, guest] = [member, reviewer, owner, client(null)]
    .map(api => api.storage.from('eclean-location-evidence'))
  denied(await other.upload(site, file, options))
  denied(await author.upload(site + '.jpg', file, options))
  denied(await author.upload(site, new Blob(['not a photo'], {type:'text/plain'}), {contentType:'text/plain'}))
  ok(await author.upload(site, file, options))
  denied(await author.update(site, file, options))
  for (const role of [guest, other]) denied(await role.download(site))
  const removed = await other.remove([site])
  if (removed.error) denied(removed)
  else assert.equal(removed.data.length, 0)
  const picture = ok(await moderator.download(site))
  assert.deepEqual(Buffer.from(await picture.arrayBuffer()), source)
  ok(await reviewer.rpc('review_submission', {
    p_id: suggestion.id, p_decision:'approved', p_type:'suggestion', p_note:'Public site reviewed'
  }))
  for (const role of [guest, other, moderator]) denied(await role.download(site))
  ok(await author.download(site))
  assert.equal(ok(await author.remove([site])).length, 1)
  denied(await author.upload(site, file, options))
  console.log('Verified private location transfer, review-only access, removal and denial after publication.')
}
