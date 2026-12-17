import test from 'node:test'
import assert from 'node:assert/strict'
import {isWorkspace,availableSections,resolveSection,activityStatus,filterActivityStatus} from '../src/workspace-navigation.js'
test('navigation hides privileged destinations for ordinary volunteers',()=>{
 const sections=availableSections()
 assert.equal(sections.length,6)
 assert.equal(resolveSection('#event-create',sections),'event-workspace')
 for(const section of sections) assert.equal(isWorkspace('#'+section.id),true)
 assert.equal(isWorkspace('#activity/123'),false)
 assert.equal(resolveSection('#admin-workspace',sections),'workspace-overview')
 assert.equal(resolveSection('#participation',sections),'participation')
})
test('organizers and administrators have independent navigation permissions',()=>{
 assert.equal(availableSections({organizer:true}).some(s=>s.id==='admin-workspace'),false)
 assert.equal(availableSections().some(s=>s.id==='event-workspace'),true)
 assert.equal(availableSections({organizer:true,admin:true}).length,7)
})
test('activity status distinguishes closed, ended and active events',()=>{
 const now=Date.parse('2026-12-10T03:00:00Z')
 const base={starts_at:'2026-12-10T04:00:00Z',ends_at:'2026-12-10T05:00:00Z',lifecycle_status:'scheduled'}
 assert.equal(activityStatus(base,now),'Upcoming')
 assert.equal(activityStatus({...base,lifecycle_status:'canceled'},now),'Canceled')
 assert.equal(activityStatus({...base,lifecycle_status:'completed'},now),'Completed')
 assert.equal(activityStatus({...base,starts_at:'2026-12-10T02:00:00Z'},now),'In progress')
 assert.equal(activityStatus({...base,starts_at:'2026-12-10T01:00:00Z',ends_at:'2026-12-10T02:00:00Z'},now),'Ended')
 assert.equal(activityStatus({},now),'Unavailable')
 assert.equal(filterActivityStatus([base,{...base,lifecycle_status:'canceled'}],'Upcoming',now).length,1)
})
