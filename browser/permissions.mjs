// Direct PostgREST acceptance checks on disposable local Auth and Postgres only.
// No client-side visibility check, service key or shared authentication state.
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

export async function permissions() {
  const { PGHOST, PGDATABASE, ECLEAN_QA_DIR, ECLEAN_QA_PASSWORD } = process.env
  assert(PGHOST === ECLEAN_QA_DIR && /^\/tmp\/eclean-qa\.[A-Za-z0-9]+$/.test(PGHOST) && PGDATABASE === 'eclean_qa')
  const event = randomUUID()
  const registration = randomUUID()
  // Owner-only setup, separate from the requests below.
  execFileSync('psql', ['-Xq','-v','ON_ERROR_STOP=1'], {input: `
    insert into public.events (id, creator_id, category, title, description, location, starts_at, ends_at,
      capacity, supplies, participant_instructions, permission_confirmed, safety_plan, waste_handover_plan, review_status)
    select '${event}', id, 'Cleanup drive', 'Demo permission checks','Fictional private roster','Park gate',
      now()+interval '2 days',now()+interval '3 days',2,'Gloves','Meet the host',true,'Safety desk','Recovery center','approved'
      from auth.users where email='individual@example.com';
    insert into public.event_registrations (id, event_id, user_id, volunteer_name)
      select '${registration}','${event}',id,'Demo participant' from auth.users where email='second@example.com';
    insert into public.event_registrations (event_id, user_id, volunteer_name)
      select '${event}',id,'Demo other' from auth.users where email='editor@example.com';
  `})
  async function session(role) {
    const response = await fetch('http://127.0.0.1:55487/token?grant_type=password', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({email:role+'@example.com',password:ECLEAN_QA_PASSWORD})
    })
    if (!response.ok) throw Error('Could not start isolated permission test')
    const {access_token, user} = await response.json()
    return {id:user.id, authorization:'Bearer '+access_token}
  }
  async function request(actor, resource, method='GET', body) {
    const headers = {'Content-Type':'application/json', Prefer:'return=representation'}
    if (actor) headers.Authorization = actor.authorization
    const r = await fetch('http://127.0.0.1:55488/'+resource, {method, headers, redirect:'error',body:JSON.stringify(body)})
    return {status:r.status, rows:r.ok ? await r.json() : []}
  }
  function denied(result) {
    assert([401,403].includes(result.status) || (result.status===200 && result.rows.length===0),
      'Expected permission refusal or zero affected rows, got ' + result.status)
  }
  const host = await session('individual')
  const volunteer = await session('second')
  const unrelated = await session('delegate')
  const roster = 'event_registrations?event_id=eq.'+event
  const target = 'events?id=eq.'+event
  denied(await request(null, roster))
  denied(await request(unrelated, roster))
  assert.equal((await request(volunteer,roster)).rows.length,1)
  denied(await request(volunteer,roster+'&user_id=neq.'+volunteer.id,'PATCH',{status:'withdrawn'}))
  denied(await request(volunteer,'platform_admins','POST',{user_id:volunteer.id}))
  denied(await request(volunteer,'rpc/record_event_attendance','POST',
    {p_registration:registration,p_status:'present',p_minutes:60}))
  denied(await request(unrelated,target,'PATCH',{lifecycle_status:'canceled'}))
  denied(await request(host,target,'PATCH',{capacity:1}))
  denied(await request(host,target,'PATCH',{lifecycle_status:'completed'}))
  denied(await request(host,'rpc/review_submission','POST',
    {p_id:event,p_type:'event',p_decision:'approved',p_note:'Attempted review'}))
  const unchanged = await request(host,target)
  assert.equal(unchanged.rows[0].capacity,2)
  assert.equal(unchanged.rows[0].lifecycle_status,'scheduled')
  assert.equal((await request(host,roster+'&status=eq.registered')).rows.length,2)
}
