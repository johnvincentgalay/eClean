import test from 'node:test'
import assert from 'node:assert/strict'
import { documentIssue, encodeDocuments } from '../src/event-documents.js'

const pdf = new File(['%PDF-1.7\n%%EOF'], 'confidential-name.pdf', {type:'application/pdf'})
const image = new File([Uint8Array.of(255,216,255,224,0,16)], 'private.jpg', {type:'image/jpeg'})

test('documents use fixed kinds and preserve bytes without retaining filenames', async () => {
  const docs = await encodeDocuments({proposal:pdf, permission:image})
  assert.deepEqual(docs.map(d => d.kind), ['proposal','permission'])
  assert.deepEqual(docs.map(d => d.media_type), ['application/pdf','image/jpeg'])
  assert.equal(atob(docs[0].data), await pdf.text())
  assert.deepEqual(Buffer.from(docs[1].data,'base64'), Buffer.from(await image.arrayBuffer()))
  assert.doesNotMatch(JSON.stringify(docs), /confidential|private/)
})

test('one supporting file suffices and the size limit is inclusive', async () => {
  const bytes = new Uint8Array(2097152)
  bytes.set([137,80,78,71,13,10,26,10])
  const file = new File([bytes], 'scan.png', {type:'image/png'})
  assert.equal(documentIssue(file), '')
  assert.equal((await encodeDocuments({supporting:file}))[0].data.length, 2796204)
  assert.match(documentIssue(new File([bytes, 'x'], 'large.png', {type:'image/png'})), /2 MiB/)
})

test('empty, invalid, renamed and unknown attachments are rejected', async () => {
  await assert.rejects(encodeDocuments({}), /at least one/)
  await assert.rejects(encodeDocuments({proposal:new File([], 'empty.pdf',{type:pdf.type})}), /non-empty/)
  await assert.rejects(encodeDocuments({permission:new File(['plain'], 'file.txt',{type:'text\/plain'})}), /PDF, JPEG/)
  await assert.rejects(encodeDocuments({supporting:new File(['text'], 'fake.pdf',{type:pdf.type})}), /does not match/)
  await assert.rejects(encodeDocuments({other:pdf}), /Unknown/)
})
