\set ON_ERROR_STOP on
-- Candidate 10 only. All fixtures roll back.
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.profiles(id,display_name)
values('00000000-0000-4000-8000-000000000002','Demo volunteer');
insert into public.organizations(created_by,name,description,review_status)
values('00000000-0000-4000-8000-000000000001','Demo group','Fictional host group','approved')
returning id as org
\gset
insert into public.organization_members(organization_id,user_id,role)
values(:'org','00000000-0000-4000-8000-000000000003','organizer');

-- Both the approved owner and designated organizer can use legacy RETURNING.
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,
  supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
values(:'org','Cleanup drive','Demo group activity','Fictional activity','Public meeting point',
  now()+interval '1 day',now()+interval '25 hours',1,'Gloves','Meet the host',
  true,'First aid team on site','Coordinated handover') returning id as event
\gset
set local test.event=:'event';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,
  supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
values(:'org','Tree planting','Demo tree planting','Fictional activity','Public meeting point',
  now()+interval '1 day',now()+interval '25 hours',5,'Gloves','Meet the host',
  true,'First aid team on site','Reuse all pots') returning id as own
\gset
set local test.own=:'own';
delete from public.organization_members where organization_id=:'org';
do $$ begin
  if eclean_private.can_manage_event(current_setting('test.own')::uuid)
  then raise exception 'Former organizer still manages event'; end if;
  begin
    perform public.review_submission('event',current_setting('test.own')::uuid,'approved','');
    raise exception 'Former organizer reviewed own submission';
  exception when insufficient_privilege then null; end;
  begin
    update public.events set review_status='rejected' where id=current_setting('test.event')::uuid;
    raise exception 'Direct update skipped rejection reason';
  exception when others then if sqlerrm <> 'Enter a rejection reason' then raise; end if; end;
  begin
    perform public.review_submission('event',current_setting('test.event')::uuid,'rejected',E'a\t\nb');
    raise exception 'Whitespace-padded reason was accepted';
  exception when others then if sqlerrm <> 'Enter a rejection reason' then raise; end if; end;
  if exists(select 1 from public.review_history) then raise exception 'Invalid review recorded'; end if;
end $$;
select public.review_submission('event',:'event','approved','Site arrangements reviewed');

-- A nonmember can register but cannot submit on behalf of the host.
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select 1 from public.events where id=current_setting('test.own')::uuid)
  then raise exception 'Unrelated user sees pending organization event'; end if;
  begin
    insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,
      supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
    select id,'Cleanup drive','Demo group activity','Fictional activity','Public meeting point',
      now()+interval '1 day',now()+interval '25 hours',2,'Gloves','Meet the host',
      true,'First aid team on site','Coordinated handover' from public.organizations;
    raise exception 'Unrelated user submitted an organization event';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.events(category,title,description,location,starts_at,ends_at,capacity,
      supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
    values('Cleanup drive','Demo without safety','Fictional activity','Public meeting point',
      now()+interval '1 day',now()+interval '25 hours',2,'Gloves','Meet the host',
      true,repeat(E'\n',10),'Coordinated handover');
    raise exception 'Blank safety plan accepted';
  exception when check_violation then null; end;
end $$;
select public.set_event_registration(:'event',true);

-- Create non-public, non-joinable and individually hosted fixtures. None of
-- these count as available except for the future approved individual event.
reset role;
insert into public.events(creator_id,category,title,description,location,starts_at,ends_at,capacity,
  supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status,lifecycle_status)
select '00000000-0000-4000-8000-000000000001','Cleanup drive','Demo '||n,'Fictional activity',
  'Public meeting point',now()+delay,now()+delay+interval '1 hour',3,'Gloves','Meet the host',
  true,'First aid team on site','Coordinated handover',review,lifecycle
from (values
  (1,interval '1 day','approved','scheduled'),
  (2,interval '1 day','rejected','scheduled'),
  (3,interval '1 day','approved','canceled'),
  (4,interval '-1 day','approved','scheduled'),
  (5,interval '-1 day','approved','completed')
) as cases(n,delay,review,lifecycle);
select array_agg(id) as ids from public.events
\gset
set local test.ids=:'ids';
set local role anon;
set local request.jwt.claim.sub='';
do $$
declare ids uuid[] := current_setting('test.ids')::uuid[];
begin
  if has_schema_privilege('anon','eclean_private','USAGE') or
     has_table_privilege('anon','public.event_registrations','SELECT')
  then raise exception 'Unnecessary access granted to anonymous clients'; end if;
  if (select count(*) from public.event_availability(ids||ids)) <> 2 or
     (select spots_left from public.event_availability(ids) where event_id=current_setting('test.event')::uuid) is distinct from 0 or
     (select spots_left from public.event_availability(ids) where event_id<>current_setting('test.event')::uuid) is distinct from 3
  then raise exception 'Availability leaked an ineligible event or miscounted places'; end if;
  if exists(select 1 from public.event_availability(array_fill(current_setting('test.event')::uuid,array[1001])))
  then raise exception 'Unbounded availability request'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
select public.set_event_registration(:'event',false);
do $$ begin
  if (select spots_left from public.event_availability(array[current_setting('test.event')::uuid])) is distinct from 1
  then raise exception 'Withdrawal did not release a place'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
  begin
    update public.events set review_status='pending',ends_at='infinity' where id=current_setting('test.event')::uuid;
    raise exception 'Infinite event schedule accepted';
  exception when check_violation then null; end;
end $$;
rollback;
