\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.organizations(id,created_by,name,description,review_status) values
('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Host group','Fictional host organization','approved');
insert into public.profiles(id,display_name) values
('00000000-0000-4000-8000-000000000002','Test Volunteer'),('00000000-0000-4000-8000-000000000003','Test Administrator');
insert into public.events(id,creator_id,organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values
('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Coastal cleanup','Example public event','Public meeting place',now()+interval '10 days',now()+interval '10 days 2 hours',1,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','approved'),
('33333333-3333-4333-8333-333333333333','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Pending cleanup','Example pending event','Public meeting place',now()+interval '10 days',now()+interval '10 days 2 hours',10,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','pending');
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin
  perform public.set_event_registration('22222222-2222-4222-8222-222222222222',true);
  raise exception 'anonymous registration allowed';
 exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.organization_members)<>0 then raise exception 'test requires nonmember'; end if;
 begin
  perform public.set_event_registration('33333333-3333-4333-8333-333333333333',true);
  raise exception 'unexpected registration success';
 exception when others then if sqlerrm<>'Event is not open for registration' then raise; end if; end;
 if public.set_event_registration('22222222-2222-4222-8222-222222222222',true)<>'registered' then raise exception 'nonmember cannot register'; end if;
 perform public.set_event_registration('22222222-2222-4222-8222-222222222222',true);
 if (select count(*) from public.event_registrations)<>1 then raise exception 'duplicate registration'; end if;
 begin
  update public.event_registrations set status='withdrawn';
  raise exception 'direct registration write allowed';
 exception when insufficient_privilege then null; end;
end $$;
insert into public.location_suggestions(location,category,description) values('Saray public shore','Cleanup drive','A fictional suggestion for an authorized public site.');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from public.event_registrations)<>0 then raise exception 'unrelated user sees registrations'; end if;
 begin
  perform public.set_event_registration('22222222-2222-4222-8222-222222222222',true);
  raise exception 'unexpected registration success';
 exception when others then if sqlerrm<>'Event is full' then raise; end if; end;
end $$;
update public.location_suggestions set review_status='approved';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.event_registrations)<>1 then raise exception 'host cannot see participant'; end if;
 if (select count(id) from public.location_suggestions)<>1 then raise exception 'approved suggestion not visible'; end if;
end $$;
insert into public.announcements(event_id,organization_id,message) values('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','Bring drinking water.');
update public.events set starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day',review_status='pending' where id='22222222-2222-4222-8222-222222222222';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.events where id='22222222-2222-4222-8222-222222222222')<>1 then raise exception 'participant lost access to rescheduled event'; end if;
 if (select count(*) from public.event_updates where update_type='rescheduled')<>1 then raise exception 'missing schedule update'; end if;
 if (select count(*) from public.announcements)<>1 then raise exception 'participant cannot see announcement'; end if;
 perform public.set_event_registration('22222222-2222-4222-8222-222222222222',false);
 if (select status from public.event_registrations)<>'withdrawn' then raise exception 'withdrawal failed'; end if;
 if (select count(*) from public.announcements)<>0 then raise exception 'withdrawn user sees announcements'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.events set review_status='approved' where id='22222222-2222-4222-8222-222222222222';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select public.set_event_registration('22222222-2222-4222-8222-222222222222',true);
do $$ begin
 if (select count(*) from public.event_registrations)<>1 then raise exception 're-registration duplicate'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update public.events set lifecycle_status='canceled' where id='22222222-2222-4222-8222-222222222222';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.event_updates where update_type='canceled')<>1 then raise exception 'missing cancellation update'; end if;
end $$;
rollback;
