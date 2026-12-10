import test from 'node:test'
import assert from 'node:assert/strict'
import {participantFields,participantInstructions} from '../src/participant-arrangements.js'
const valid=new Map(participantFields.map(([key])=>[key,'Public event arrangements']))
test('participant information includes eligibility, public contact, offline route and first aid',()=>{
 const result=participantInstructions(valid,'Bring gloves.')
 for(const [,label] of participantFields)assert.ok(result.includes(label+':'))
})
test('missing participant arrangements are rejected',()=>{
 for(const [key] of participantFields){const input=new Map(valid);input.delete(key);assert.throws(()=>participantInstructions(input,'Bring gloves.'))}
})
test('maximum inputs fit existing database constraint',()=>{
 const input=new Map(participantFields.map(([key,,min,max])=>[key,'x'.repeat(max)]))
 assert.ok(participantInstructions(input,'x'.repeat(500)).length<=1500)
})
