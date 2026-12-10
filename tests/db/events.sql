\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.organizations(id,created_by,name,description,review_status) values
('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Host group','Fictional host organization','approved');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.events(organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
values('11111111-1111-4111-8111-111111111111','Cleanup drive','Coastal cleanup','Example public event','Public meeting place',now()+interval '10 days',now()+interval '10 days 2 hours',20,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged');
do $$ begin
  begin
    update public.events set review_status='approved';
    raise exception 'organizer can approve event';
  exception when insufficient_privilege then null; end;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(id) from public.events)<>0 then raise exception 'pending event leaked'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.events)<>0 then raise exception 'pending event visible to unrelated user'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.events set review_status='approved';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(id) from public.events)<>1 then raise exception 'approved event not visible'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 update public.events set lifecycle_status='canceled';
 if found then raise exception 'unrelated user canceled event'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update public.events set starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day',review_status='pending';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(id) from public.events)<>0 then raise exception 'unreviewed new schedule published'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.events set review_status='approved';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
update public.events set lifecycle_status='canceled';
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if (select count(id) from public.events where lifecycle_status='canceled')<>1 then raise exception 'cancellation not visible'; end if;
end $$;
rollback;
