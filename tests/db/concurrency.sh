#!/usr/bin/env bash
# Run only after bootstrap.sql and the migrations in an isolated eclean_test DB.
set -euo pipefail
: "${PGHOST:=localhost}" "${PGUSER:=postgres}"
export PGHOST PGUSER PGDATABASE=eclean_test
case "$PGHOST" in
  localhost|127.0.0.1|/*) ;;
  *) echo 'Use a local test database.' >&2; exit 1 ;;
esac

db() { psql -X -qAt -v ON_ERROR_STOP=1 "$@"; }
# Auth has a single-column fixture in the test harness only.
event=$(db <<'SQL'
begin;
do $$ begin
  if current_database() <> 'eclean_test' or
     (select count(*) from information_schema.columns where table_schema='auth' and table_name='users') <> 1
  then raise exception 'Expected isolated bootstrap.sql database'; end if;
end $$;
insert into public.profiles(id,display_name) values
 ('00000000-0000-4000-8000-000000000002','Demo volunteer A'),
 ('00000000-0000-4000-8000-000000000003','Demo volunteer B');
insert into public.events(creator_id,category,title,description,location,starts_at,ends_at,capacity,
 supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values ('00000000-0000-4000-8000-000000000001','Cleanup drive','Demo registration race',
 'Fictional activity','Public meeting point',now()+interval '1 day',now()+interval '25 hours',
 1,'Gloves','Meet the host',true,'Supervised site','Host collects waste','approved') returning id;
commit;
SQL
)
work=$(mktemp -d)
cleanup() {
  wait || true
  db -v event="$event" <<'SQL'
begin;
delete from public.event_registrations where event_id=:'event';
delete from public.events where id=:'event';
delete from public.profiles where id in ('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003');
commit;
SQL
  rm -f "$work/ready" "$work/first" "$work/second"
  rmdir "$work"
}
trap cleanup EXIT

# Keep A uncommitted until PostgreSQL confirms B is waiting on A's lock.
export READY="$work/ready"
db -v event="$event" >"$work/first" <<'SQL' &
begin;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select public.set_event_registration(:'event',true);
reset role;
\! touch "$READY"
do $$
declare deadline timestamptz := clock_timestamp()+interval '10 seconds';
begin
  while not exists (
    select 1 from pg_stat_activity
    where application_name='eclean-last-slot-B' and pg_backend_pid()=any(pg_blocking_pids(pid))
  ) loop
    if clock_timestamp() > deadline then raise exception 'Registrations did not overlap'; end if;
    perform pg_stat_clear_snapshot();
    perform pg_sleep(0.02);
  end loop;
end $$;
commit;
SQL
first=$!
for _ in {1..200}; do [[ -f "$READY" ]] && break; sleep .025; done
[[ -f "$READY" ]] || { echo 'First registration did not start.' >&2; exit 1; }
if PGAPPNAME=eclean-last-slot-B db -v event="$event" >"$work/second" 2>&1 <<'SQL'
begin;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select public.set_event_registration(:'event',true);
commit;
SQL
then
  echo 'Second registration unexpectedly succeeded.' >&2
  exit 1
fi
wait "$first"
grep -qx registered "$work/first"
grep -q 'Event is full' "$work/second" || { cat "$work/second" >&2; exit 1; }
[[ $(db -c "select count(*) from public.event_registrations where event_id='$event' and status='registered'") == 1 ]]
echo 'Concurrent registration passed. One confirmed volunteer, one full-event rejection.'
