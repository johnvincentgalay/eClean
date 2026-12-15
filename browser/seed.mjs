// Executed by isolated.sh only. All emails are fictional. GoTrue confirms
// accounts locally, without outbound mail or credentials for a hosted project.
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const {PGHOST, PGDATABASE, ECLEAN_QA_DIR, ECLEAN_QA_PASSWORD, ECLEAN_QA_ADMIN_PASSWORD} = process.env
assert(PGHOST === ECLEAN_QA_DIR && /^\/tmp\/eclean-qa\.[A-Za-z0-9]+$/.test(PGHOST) &&
  PGDATABASE === 'eclean_qa' && ECLEAN_QA_PASSWORD && ECLEAN_QA_ADMIN_PASSWORD)

for (const role of ['host', 'admin', 'organizer', 'volunteer', 'recovery', 'second', 'owner', 'delegate', 'individual', 'editor']) {
  const password = role === 'admin' ? ECLEAN_QA_ADMIN_PASSWORD : ECLEAN_QA_PASSWORD
  const result = await fetch('http://127.0.0.1:55487/signup', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({email: role + '@example.com', password}),
  })
  assert(result.ok && (await result.json()).user.role === 'authenticated', 'Local Auth setup failed for ' + role)
}

// Only the test database owner can arrange administrative access or past dates.
// The past activity makes completion testable without circumventing lifecycle checks.
execFileSync('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1'], {input: `
  begin;
  insert into public.platform_admins select id from auth.users where email='admin@example.com';
  insert into public.profiles (id, display_name)
    select id, 'Demo coordinator' from auth.users where email='organizer@example.com';
  with past as (
    insert into public.events (creator_id, category, title, description, location,
      starts_at, ends_at, capacity, supplies, participant_instructions, permission_confirmed,
      safety_plan, waste_handover_plan, review_status)
    select id, 'Cleanup drive', 'Demonstration park cleanup', 'Fictional completed fieldwork',
      'Example park', now()-interval '3 hours', now()-interval '1 hour', 3,
      'Gloves and sacks', 'Meet at the gate', true,
      'Stay on the marked path', 'Local recovery center', 'approved'
    from auth.users where email='host@example.com' returning id
  )
  insert into public.event_registrations (event_id, user_id, volunteer_name)
    select past.id, u.id, 'Demo volunteer' from past, auth.users u where u.email='volunteer@example.com';
  commit;
`})
