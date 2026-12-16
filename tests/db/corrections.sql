\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
insert into public.organizations(name,description) values ('Admin group','Fictional admin group');
insert into public.location_suggestions(location,category,description) values ('Park gate','Cleanup drive','Fictional public location');
do $$ begin
  begin
    update public.organizations set review_status='approved';
    raise exception 'Self-approved group';
  exception when insufficient_privilege then null; end;
  begin
    perform public.review_submission('suggestion',(select id from public.location_suggestions limit 1),'approved','');
    raise exception 'Self-approved suggestion';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into public.organizations(name,description) values ('Group A','Fictional group for testing') returning id as org \gset
insert into public.organizations(name,description) values ('Group B','Fictional group with old feedback') returning id as old_org \gset
insert into public.events(category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,
  permission_confirmed,safety_plan,waste_handover_plan)
values ('Cleanup drive','Demo cleanup','Fictional cleanup','Park gate',now()+interval '1 day',now()+interval '25 hours',
  5,'Gloves','Meet the host',true,'First aid station','Recovery center') returning id as event \gset
set local test.event=:'event';
do $$ begin
  begin
    perform public.request_correction('event',current_setting('test.event')::uuid,'Pretend to review');
    raise exception 'Host rejected event';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select public.request_correction('organization',:'org','Clarify the group purpose.');
select public.review_submission('organization',:'old_org','rejected','Private administrative note');
select public.request_correction('event',:'event','Name the handover point.');
do $$ begin
  if (select count(*) from public.review_history) <> 3 then raise exception 'Unexpected history'; end if;
  if exists (select from public.submission_feedback) then raise exception 'Admin implicitly a host'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists (select from public.submission_feedback) then raise exception 'Unrelated account read feedback'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
  if (select count(*) from public.submission_feedback) <> 2 or exists (select from public.review_history)
    or exists (select from public.submission_feedback where reason like 'Private%')
  then raise exception 'Incorrect host visibility'; end if;
  begin
    delete from public.submission_feedback;
    raise exception 'Host edited feedback';
  exception when insufficient_privilege then null; end;
end $$;
update public.events set review_status='pending', starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day';
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
select public.review_submission('event',:'event','rejected','Old client internal note');
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
  if exists (select from public.submission_feedback where target_type='event') then raise exception 'Stale reason'; end if;
end $$;
set local role anon;
do $$ begin
  begin
    perform reason from public.submission_feedback;
    raise exception 'Anonymous feedback access';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
