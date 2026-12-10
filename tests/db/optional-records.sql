\set ON_ERROR_STOP on
begin;
insert into public.organizations(id,created_by,name,description,review_status) values
('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Host group','Fictional host organization','approved');
insert into public.events(id,creator_id,organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values
('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Coastal cleanup','Example public event','Public meeting place',now()-interval '4 hours',now()-interval '2 hours',5,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','approved'),
('33333333-3333-4333-8333-333333333333','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Future cleanup','Example future event','Public meeting place',now()+interval '1 day',now()+interval '1 day 2 hours',5,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','approved');
insert into public.event_registrations(id,event_id,organization_id,user_id,volunteer_name) values
('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000002','Present volunteer'),
('55555555-5555-4555-8555-555555555555','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000003','Absent volunteer'),
('66666666-6666-4666-8666-666666666666','33333333-3333-4333-8333-333333333333','11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000002','Future volunteer');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin
  perform public.record_event_attendance('44444444-4444-4444-8444-444444444444','present',60);
  raise exception 'Volunteer recorded own attendance';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin
  perform public.record_event_attendance('66666666-6666-4666-8666-666666666666','present',60);
  raise exception 'Unexpected early attendance';
 exception when others then if sqlerrm<>'Attendance is available after an approved event ends, before completion' then raise; end if; end;
 begin
  perform public.finalize_event_with_options('22222222-2222-4222-8222-222222222222','Cleanup outcomes',null,null,false,false);
  raise exception 'Unexpected completion';
 exception when others then if sqlerrm<>'Record attendance for all registered volunteers first' then raise; end if; end;
 begin
  perform public.record_event_attendance('44444444-4444-4444-8444-444444444444','present',121);
  raise exception 'Unexpected excess hours';
 exception when others then if sqlerrm<>'Invalid attendance or service minutes' then raise; end if; end;
end $$;
select public.record_event_attendance('44444444-4444-4444-8444-444444444444','present',null);
do $$ begin
 begin
  perform public.record_event_attendance('55555555-5555-4555-8555-555555555555','absent',null);
  raise exception 'Unexpected null absent minutes';
 exception when others then if sqlerrm<>'Invalid attendance or service minutes' then raise; end if; end;
end $$;
select public.record_event_attendance('55555555-5555-4555-8555-555555555555','absent',0);
do $$ begin
 begin
  perform public.finalize_event_with_options('22222222-2222-4222-8222-222222222222','Cleanup outcomes',null,null,false,null);
  raise exception 'Unexpected null certificate choice';
 exception when others then if sqlerrm<>'Choose whether to issue certificates' then raise; end if; end;
end $$;
do $$ begin
 begin
  perform public.finalize_event_with_options('22222222-2222-4222-8222-222222222222','Cleanup outcomes','https://example.org/photo',null,false,false);
  raise exception 'Missing media consent allowed';
 exception when check_violation then null; end;
end $$;
select public.finalize_event_with_options('22222222-2222-4222-8222-222222222222','Cleanup outcomes','https://example.org/before','https://example.org/after',true,false);
do $$ begin
 if (select count(*) from public.certificates)<>0 then raise exception 'Certificates issued despite opting out'; end if;
 if not exists(select 1 from public.attendance where registration_id='44444444-4444-4444-8444-444444444444' and status='present' and service_minutes is null) then raise exception 'Optional service time lost'; end if;
 if (select lifecycle_status from public.events where id='22222222-2222-4222-8222-222222222222')<>'completed' then raise exception 'Not completed'; end if;
 begin
  perform public.record_event_attendance('44444444-4444-4444-8444-444444444444','present',60);
  raise exception 'Completed attendance changed';
 exception when others then if sqlerrm<>'Attendance is available after an approved event ends, before completion' then raise; end if; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from public.certificates)<>0 then raise exception 'Unexpected certificate'; end if;
 if (select count(*) from public.attendance)<>1 then raise exception 'Other attendance exposed'; end if;
 if (select count(*) from public.event_outcomes)<>1 then raise exception 'Report unavailable'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (select count(*) from public.certificates)<>0 then raise exception 'Absent volunteer received certificate'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin
  perform count(*) from public.certificates;
  raise exception 'Anonymous certificate access';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
