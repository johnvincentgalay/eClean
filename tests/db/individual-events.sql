\set ON_ERROR_STOP on
begin;
create function public.test_event_insert_debug() returns trigger
language plpgsql as $fn$
begin
  raise notice 'individual event row: org=%, review=%, lifecycle=%, starts=%, creator=%',
    new.organization_id,new.review_status,new.lifecycle_status,new.starts_at,new.creator_id;
  return new;
end
$fn$;
create trigger test_event_insert_debug before insert on public.events
for each row execute function public.test_event_insert_debug();
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.profiles(id,display_name) values
('00000000-0000-4000-8000-000000000001','Individual Host'),
('00000000-0000-4000-8000-000000000002','Test Volunteer'),
('00000000-0000-4000-8000-000000000003','Test Administrator');

-- An individual can submit an event without an organization.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select auth.uid() as auth_uid,current_setting('request.jwt.claim.sub',true) as jwt_sub,
       null::uuid is null as org_null_check,
       (null::uuid is null or public.can_manage_org(null::uuid)) as org_host_check,
       (now()+interval '10 days')>now() as future_check,
       (select is_nullable from information_schema.columns where table_schema='public' and table_name='events' and column_name='organization_id') as org_nullable,
       (select column_default from information_schema.columns where table_schema='public' and table_name='events' and column_name='review_status') as review_default,
       (select column_default from information_schema.columns where table_schema='public' and table_name='events' and column_name='lifecycle_status') as lifecycle_default,
       has_column_privilege('authenticated','public.events','creator_id','INSERT') as creator_insertable,
       (select jsonb_agg(jsonb_build_object('name',policyname,'permissive',permissive,'command',cmd,'check',with_check)) from pg_policies where schemaname='public' and tablename='events') as all_event_policies;
insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
values(
 null,'Cleanup drive','Individual coastal cleanup',
 'A fictional cleanup event submitted by an individual host.','Public meeting place',
 now()+interval '10 days',now()+interval '10 days 2 hours',1,'Gloves and sacks',
 'Meet at the public meeting point.','true','Supervised safe site','Organizer will coordinate waste handover'
)
;
select id as individual_event_id from public.events where title='Individual coastal cleanup'
\gset
select set_config('test.individual_event_id', :'individual_event_id', true);
do $$ begin
 if (select organization_id from public.events where id=current_setting('test.individual_event_id')::uuid) is not null then
   raise exception 'Individual event unexpectedly has an organization';
 end if;
 if (select creator_id from public.events where id=current_setting('test.individual_event_id')::uuid)<>'00000000-0000-4000-8000-000000000001' then
   raise exception 'Individual creator was not recorded';
 end if;
 begin
   update public.events set review_status='approved' where id=current_setting('test.individual_event_id')::uuid;
   raise exception 'Individual host approved their own event';
 exception when insufficient_privilege then null; end;
end $$;

-- Pending events remain private to their creator and administrators.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.events where id=current_setting('test.individual_event_id')::uuid)<>0 then
   raise exception 'Pending individual event leaked to another user';
 end if;
 begin
   perform public.set_event_registration(current_setting('test.individual_event_id')::uuid,true);
   raise exception 'Volunteer registered for a pending event';
 exception when others then
   if sqlerrm<>'Event is not open for registration' then raise; end if;
 end;
end $$;

-- Administrator approval publishes the individual event.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.events set review_status='approved' where id=current_setting('test.individual_event_id')::uuid;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(*) from public.events where id=current_setting('test.individual_event_id')::uuid)<>1 then
   raise exception 'Approved individual event is not public';
 end if;
end $$;

-- A volunteer registers without joining an organization; capacity remains enforced.
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select public.set_event_registration(current_setting('test.individual_event_id')::uuid,true);
do $$ begin
 if (select count(*) from public.event_registrations where event_id=current_setting('test.individual_event_id')::uuid and status='registered')<>1 then
   raise exception 'Volunteer registration missing';
 end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 begin
   perform public.set_event_registration(current_setting('test.individual_event_id')::uuid,true);
   raise exception 'Event capacity was exceeded';
 exception when others then
   if sqlerrm<>'Event is full' then raise; end if;
 end;
end $$;

-- The individual host can manage participants and post announcements.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.event_registrations where event_id=current_setting('test.individual_event_id')::uuid)<>1 then
   raise exception 'Individual host cannot see participants';
 end if;
end $$;
insert into public.announcements(event_id,message)
values(current_setting('test.individual_event_id')::uuid,'Bring drinking water.');
do $$ begin
 if (select organization_id from public.announcements where event_id=current_setting('test.individual_event_id')::uuid) is not null then
   raise exception 'Announcement host does not match individual event';
 end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.announcements where event_id=current_setting('test.individual_event_id')::uuid)<>1 then
   raise exception 'Registered volunteer cannot read announcement';
 end if;
end $$;
select public.set_event_registration(current_setting('test.individual_event_id')::uuid,false);
do $$ begin
 if (select count(*) from public.announcements where event_id=current_setting('test.individual_event_id')::uuid)<>0 then
   raise exception 'Withdrawn volunteer can still read announcements';
 end if;
end $$;

-- The host can reschedule and cancel an individual event; each change is recorded.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update public.events
set starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day',review_status='pending'
where id=current_setting('test.individual_event_id')::uuid;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.events set review_status='approved' where id=current_setting('test.individual_event_id')::uuid;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update public.events set lifecycle_status='canceled' where id=current_setting('test.individual_event_id')::uuid;
do $$ begin
 if (select count(*) from public.event_updates where event_id=current_setting('test.individual_event_id')::uuid and update_type='canceled')<>1 then
   raise exception 'Individual event cancellation was not recorded';
 end if;
 if (select count(*) from public.event_updates where event_id=current_setting('test.individual_event_id')::uuid and update_type='rescheduled')<>1 then
   raise exception 'Individual event reschedule was not recorded';
 end if;
end $$;

-- Completion, attendance and private evidence also work for an individual host.
reset role;
insert into public.events(id,creator_id,organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values(
 '88888888-8888-4888-8888-888888888888','00000000-0000-4000-8000-000000000001',null,
 'Cleanup drive','Completed individual cleanup','A fictional completed event.',
 'Public meeting place',now()-interval '4 hours',now()-interval '2 hours',5,
 'Gloves and sacks','Meet at the public meeting point.',true,'Supervised safe site','Organizer will coordinate waste handover','approved'
);
insert into public.event_registrations(id,event_id,organization_id,user_id,volunteer_name)
values('99999999-9999-4999-8999-999999999999','88888888-8888-4888-8888-888888888888',null,'00000000-0000-4000-8000-000000000002','Test Volunteer');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into storage.objects(bucket_id,name) values('eclean-event-evidence','88888888-8888-4888-8888-888888888888/before');
select public.record_event_attendance('99999999-9999-4999-8999-999999999999','present',60);
select public.finalize_event_with_media('88888888-8888-4888-8888-888888888888','The individual host completed the activity and documented the result.',true,false);
do $$ begin
 if (select lifecycle_status from public.events where id='88888888-8888-4888-8888-888888888888')<>'completed' then
   raise exception 'Individual event was not completed';
 end if;
 if (select count(*) from public.event_outcomes where event_id='88888888-8888-4888-8888-888888888888')<>1 then
   raise exception 'Individual event outcome was not saved';
 end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.event_outcomes where event_id='88888888-8888-4888-8888-888888888888')<>1 then
   raise exception 'Registered volunteer cannot read completed outcome';
 end if;
 if (select count(*) from storage.objects where bucket_id='eclean-event-evidence')<>1 then
   raise exception 'Registered volunteer cannot read consented evidence';
 end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from storage.objects where bucket_id='eclean-event-evidence')<>0 then
   raise exception 'Unrelated user can read individual event evidence';
 end if;
end $$;
rollback;
