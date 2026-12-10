import test from 'node:test'
import assert from 'node:assert/strict'
import {photoPath,validatePhoto,evidenceLimit} from '../src/event-media.js'
test('only deterministic event evidence paths are accepted',()=>{
 const id='22222222-2222-4222-8222-222222222222'
 assert.equal(photoPath(id,'before'),id+'/before')
 assert.equal(photoPath(id,'after'),id+'/after')
 assert.throws(()=>photoPath(id,'../../secret'))
 assert.throws(()=>photoPath('invalid','before'))
})
test('photo MIME and size validation',()=>{
 assert.equal(validatePhoto({type:'image/jpeg',size:evidenceLimit}).size,evidenceLimit)
 for(const f of [{type:'image/svg+xml',size:1},{type:'image/png',size:0},{type:'image/webp',size:evidenceLimit+1},{type:'application/pdf',size:1},null])assert.throws(()=>validatePhoto(f))
})
