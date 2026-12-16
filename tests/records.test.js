import test from 'node:test'
import assert from 'node:assert/strict'
import {csvCell,attendanceCsv,safePhotoUrl,serviceTime} from '../src/records.js'
test('CSV quotes embedded commas and quotes',()=>assert.equal(csvCell('A,"B"'),'"A,""B"""'))
test('CSV protects against formula injection',()=>assert.equal(csvCell(' =SUM(1,2)'),'"\' =SUM(1,2)"'))
test('missing attendance is not falsely recorded as absent',()=>assert.match(attendanceCsv([{id:'1',volunteer_name:'Volunteer',status:'registered'}],[]),/Not recorded/))
test('photo links require HTTPS and no credentials',()=>{assert.equal(safePhotoUrl('javascript:alert(1)'),null);assert.equal(safePhotoUrl('https://a:b@example.com'),null);assert.equal(safePhotoUrl('https://example.com/photo.jpg'),'https://example.com/photo.jpg')})
test('service time preserves minutes',()=>assert.equal(serviceTime(95),'1h 35m'))
test('CSV protects leading controls and full-width spreadsheet operators',()=>{
 for (const value of ['\u200b=1','  ＋1','＠value','\tformula','\r=1']) assert.equal(csvCell(value),'"\'' + value + '"')
})
test('external photo fields refuse known signed links and token parameters',()=>{
 assert.equal(safePhotoUrl('https://example.com/storage/v1/object/sign/evidence/after'),null)
 assert.equal(safePhotoUrl('https://example.com/image?X-Amz-Signature=placeholder'),null)
 assert.equal(safePhotoUrl('https://example.com/photo?token=placeholder'),null)
 assert.equal(safePhotoUrl('https://example.com/photo?size=small'),'https://example.com/photo?size=small')
})
