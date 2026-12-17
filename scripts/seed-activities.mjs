// Explicit local database fixtures for the connected directory. Nothing here
// runs during builds, migrations, sign-in or requests to an empty directory.
import { execFileSync } from 'node:child_process'
import { events } from '../src/events.js'

const { PGHOST, PGDATABASE, PGHOSTADDR, PGSERVICE, ECLEAN_QA_DIR } = process.env
const localSocket = PGHOST === ECLEAN_QA_DIR && /^\/tmp\/eclean-qa\.[a-zA-Z0-9]+$/.test(PGHOST)
if ((!localSocket && PGHOST !== '127.0.0.1') || PGHOSTADDR || PGSERVICE ||
    !['eclean_test','eclean_qa','postgres'].includes(PGDATABASE)) {
  throw new Error('Use a disposable local database on 127.0.0.1.')
}
const host = process.argv[2]
if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(host)) {
  throw new Error('Supply the Auth UUID of an existing local host.')
}

// Fixed fixture IDs make repeated runs safe and preserve any registrations.
// A development database owner loads these as existing approved records.
execFileSync('psql', ['-Xq', '-v', 'ON_ERROR_STOP=1', '-v', 'host=' + host,
  '-v', 'activities=' + JSON.stringify(events)], {stdio:['pipe','inherit','inherit'], input:`
  begin;
  create temporary table activities on commit drop as
    select * from jsonb_to_recordset(:'activities'::jsonb) as a(
      id text, title text, category text, location text, organizer text, description text,
      starts_at timestamptz, ends_at timestamptz, capacity integer, supplies text,
      participant_instructions text, safety_plan text, waste_handover_plan text
    );
  insert into public.organizations(id, created_by, name, description, review_status)
    select distinct md5('eclean-local-host-' || organizer)::uuid, :'host'::uuid, organizer,
      'Organizing neighborhood environmental activities in Iligan City.', 'approved'
    from activities on conflict (id) do nothing;
  insert into public.events (id, creator_id, organization_id, category, title, description,
    location, starts_at, ends_at, capacity, supplies, participant_instructions,
    permission_confirmed, safety_plan, waste_handover_plan, review_status)
  select md5('eclean-local-event-' || id)::uuid, :'host'::uuid,
    md5('eclean-local-host-' || organizer)::uuid, category, title, description,
    location, starts_at, ends_at, capacity, supplies, participant_instructions,
    true, safety_plan, waste_handover_plan, 'approved'
  from activities on conflict (id) do nothing;
  commit;
`})
