\set ON_ERROR_STOP on
begin;
set local time zone 'Asia/Manila';
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000004');
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');

-- A fictional owner registers a group. A separate administrator approves it.
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into public.organizations(name,description)
values('Demo group','Fictional community group') returning id as org
\gset
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select public.review_submission('organization',:'org','approved','Demo organization reviewed');

-- An authorized organizer (not the owner) submits an event at 08:00 Manila.
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into public.organization_members(organization_id,user_id,role)
values(:'org','00000000-0000-4000-8000-000000000002','organizer');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,
  supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
values(:'org','Cleanup drive','Demo group event','Fictional morning cleanup','Public meeting point',
  current_date+1+time '08:00',current_date+1+time '10:00',3,'Gloves','Meet the organizer',
  true,'First aid team on site','Coordinated handover');
-- Match the compatible client on migrations 1–9, where INSERT ... RETURNING
-- cannot see an organization event through the original staff_events policy.
select id as event from public.events where title='Demo group event'
\gset
set local test.event=:'event';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select public.review_submission('event',:'event','approved','Demo event reviewed');

-- A nonmember needs a profile. Two attempts must yield only one registration.
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000004';
do $$ begin
  if not exists(select 1 from public.events where (starts_at at time zone 'UTC')::time = time '00:00')
  then raise exception 'Manila schedule was not preserved'; end if;
  begin
    perform public.set_event_registration(current_setting('test.event')::uuid,true);
    raise exception 'Registered without a profile';
  exception when others then
    if sqlerrm <> 'Save your individual profile before registering' then raise; end if;
  end;
end $$;
insert into public.profiles(display_name) values ('Demo nonmember');
select public.set_event_registration(:'event',true);
select public.set_event_registration(:'event',true);
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.event_registrations where status='registered') <> 1
  then raise exception 'Expected one confirmed volunteer'; end if;
end $$;

-- Losing the organizer role immediately removes participant management rights.
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
update public.organization_members set role='member' where organization_id=:'org';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select 1 from public.event_registrations) then raise exception 'Former organizer sees roster'; end if;
  update public.events set lifecycle_status='canceled';
  if found then raise exception 'Former organizer still manages event'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
update public.events set lifecycle_status='canceled' where id=:'event';

-- The instant an activity begins is already outside the registration window.
reset role;
insert into public.events(creator_id,category,title,description,location,starts_at,ends_at,capacity,
  supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values('00000000-0000-4000-8000-000000000001','Cleanup drive','Demo started event',
  'Fictional activity','Public meeting point',now(),now()+interval '1 hour',1,'Gloves',
  'Meet the organizer',true,'First aid team on site','Coordinated handover','approved');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000004';
select public.set_event_registration(:'event',false);
do $$ declare event uuid; blocked int := 0;
begin
  for event in select id from public.events loop
    begin
      perform public.set_event_registration(event,true);
      raise exception 'Registered for canceled or already started activity';
    exception when others then
      if sqlerrm <> 'Event is not open for registration' then raise; end if;
      blocked := blocked + 1;
    end;
  end loop;
  if blocked <> 2 then raise exception 'Missing registration deadline cases'; end if;
end $$;
rollback;
