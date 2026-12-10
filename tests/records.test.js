import test from 'node:test'
import assert from 'node:assert/strict'
import {csvCell,attendanceCsv,safePhotoUrl,serviceTime} from '../src/records.js'
test('CSV quotes embedded commas and quotes',()=>assert.equal(csvCell('A,"B"'),'"A,""B"""'))
test('CSV protects against formula injection',()=>assert.equal(csvCell(' =SUM(1,2)'),'"\' =SUM(1,2)"'))
test('missing attendance is not falsely recorded as absent',()=>assert.match(attendanceCsv([{id:'1',volunteer_name:'Volunteer',status:'registered'}],[]),/Not recorded/))
test('photo links require HTTPS and no credentials',()=>{assert.equal(safePhotoUrl('javascript:alert(1)'),null);assert.equal(safePhotoUrl('https://a:b@example.com'),null);assert.equal(safePhotoUrl('https://example.com/photo.jpg'),'https://example.com/photo.jpg')})
test('service time preserves minutes',()=>assert.equal(serviceTime(95),'1h 35m'))
