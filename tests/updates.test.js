import test from 'node:test'
import assert from 'node:assert/strict'
import { recentUpdates } from '../src/updates.js'
import { collectRows, activityMessages } from '../src/queries.js'

const data = {
  registrations:[{id:1,event_id:2,status:'registered',events:{title:'Cleanup'},updated_at:'2026-01-02'}],
  organizations:[{id:1,name:'Group',created_at:'2026-01-01',review_status:'approved'}],
  changes:['approved','rescheduled','canceled'].map((update_type,i) =>
    ({event_id:2,events:{title:'Cleanup'},update_type,created_at:'2026-01-0'+(i*2+1)})),
  announcements:[{event_id:2,created_at:'2026-01-04'}]
}

test('latest schedule wins, duplicate announcements collapse, missing records do not leak', () => {
  const items = recentUpdates({...data, announcements:[...data.announcements,...data.announcements]})
  assert.deepEqual(items.map(i=>i.label), ['Canceled','Organizer announcement','Registered','Approved'])
  assert.equal(items[0].href, '#participation')
  assert.equal(items.at(-1).href,'#organizations-workspace')
  assert.equal(recentUpdates({...data, registrations:[{...data.registrations[0],events:null}], changes:[]}).length,1)
})

test('withdrawals hide private messages, hosts and attendees get separate destinations', () => {
  const registrations = [{...data.registrations[0],status:'withdrawn'}]
  assert.deepEqual(recentUpdates({...data,registrations}).map(i=>i.label),['Registration withdrawn','Approved'])
  assert.equal(recentUpdates({...data,registrations:[]})[0].href,'#event-workspace')
})

test('the directory continues through provider caps and groups message filters', async () => {
  const rows = Array.from({length:1001}, (_,id) => ({id}))
  const query = () => ({range: start=>({abortSignal:()=>({data:rows.slice(start,start+37),count:rows.length})})})
  assert.deepEqual(await collectRows(query), rows)
  const sizes = []
  const client = {from:()=>client,select:()=>client,order:()=>client,in:(_,batch)=>{sizes.push(batch.length);return client},
    range:()=>({abortSignal:()=>({data:[],count:0})})}
  await activityMessages(client,'event_updates','id',rows.slice(0,176))
  assert.deepEqual(sizes,[80,80,16])
  await assert.rejects(collectRows(query,AbortSignal.abort()),{name:'AbortError'})
})
