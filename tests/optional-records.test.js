import test from 'node:test'
import assert from 'node:assert/strict'
import {serviceTime,attendanceCsv} from '../src/records.js'
test('unknown service time is different from zero',()=>{
 assert.equal(serviceTime(null),'Service time not recorded')
 assert.equal(serviceTime(undefined),'Service time not recorded')
 assert.equal(serviceTime(0),'0h 0m')
 assert.equal(serviceTime(95),'1h 35m')
})
test('CSV retains blank unknown minutes and zero for absence',()=>{
 const csv=attendanceCsv([{id:'a',volunteer_name:'Present',status:'registered'},{id:'b',volunteer_name:'Absent',status:'registered'}],[{registration_id:'a',status:'present',service_minutes:null},{registration_id:'b',status:'absent',service_minutes:0}])
 assert.ok(csv.includes('"Present","registered","present",""'))
 assert.ok(csv.includes('"Absent","registered","absent","0"'))
})
