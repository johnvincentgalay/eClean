import { test } from 'node:test'
import assert from 'node:assert/strict'
import { completionArgs, evidenceLimit, photoPath, validatePhoto } from '../src/event-media.js'

const eventId = '11111111-2222-3333-4444-555555555555'
const file = (type, bytes) => new Blob([new Uint8Array(bytes)], { type })

test('private evidence paths accept only the two slots of an event', () => {
  for (const slot of ['before', 'after']) assert.equal(photoPath(eventId, slot), eventId + '/' + slot)
  for (const slot of ['../after', 'before.png', '', 'other']) assert.throws(() => photoPath(eventId, slot))
  assert.throws(() => photoPath(eventId + '/subfolder', 'before'))
})

test('image checks enforce bucket MIME, byte size and a matching signature before decoding', async () => {
  await validatePhoto(file('image/jpeg', [255, 216, 255]))
  await validatePhoto(file('image/png', [137, 80, 78, 71, 13, 10, 26, 10]))
  await validatePhoto(file('image/webp', [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]))
  for (const bad of [null, file('image/svg+xml', [60]), file('image/png', []),
    file('image/webp', [255, 216, 255]), file('image/jpeg', evidenceLimit + 1)]) {
    await assert.rejects(validatePhoto(bad))
  }
})

test('finalization keeps mixed private and external evidence compatible without submitting object paths', () => {
  const form = new FormData()
  form.set('summary', '  Recorded fictional cleanup.  ')
  form.set('after', 'https://example.org/after.jpg')
  assert.throws(() => completionArgs(eventId, form), /permission/)
  form.set('consent', 'on')
  assert.throws(() => completionArgs(eventId, form, ['after']), /one photo/)
  assert.deepEqual(completionArgs(eventId, form, ['before']), {
    p_event: eventId, p_summary: 'Recorded fictional cleanup.', p_before: null,
    p_after: 'https://example.org/after.jpg', p_consent: true, p_issue_certificates: false
  })
  form.set('after', 'http://example.org/f.jpg')
  assert.throws(() => completionArgs(eventId, form), /HTTPS/)
  form.delete('after')
  form.set('certificates', 'on')
  assert.equal(completionArgs(eventId, form).p_issue_certificates, true)
  assert.equal(completionArgs(eventId, form).p_consent, false)
  form.delete('consent')
  assert.throws(() => completionArgs(eventId, form, ['before']), /permission/)
  form.set('before_file', file('image/jpeg', [255, 216, 255]))
  assert.throws(() => completionArgs(eventId, form), /clear/)
  form.set('summary', '       small      ')
  assert.throws(() => completionArgs(eventId, form), /outcome/)
})

test('outcomes preserve measurement context and distinguish missing quantities from zero', () => {
  const form = new FormData()
  form.set('summary','Sorted recyclables.')
  form.set('handover','Collection desk')
  assert.match(completionArgs(eventId,form).p_summary,/Waste collected · Not recorded/)
  form.set('waste_amount','3 bags')
  assert.throws(() => completionArgs(eventId,form), /Measured/)
  form.set('waste_basis','Estimated')
  assert.match(completionArgs(eventId,form).p_summary,/Estimated · 3 bags\nHandover · Collection desk/)
  form.set('summary','a'.repeat(2000))
  assert.throws(() => completionArgs(eventId,form), /Shorten/)
})
