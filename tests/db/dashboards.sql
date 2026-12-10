\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.organizations(id,created_by,name,description) values
('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Host group','Fictional host organization');
insert into public.location_suggestions(id,submitted_by,location,category,description) values
('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000002','Public shoreline','Cleanup drive','Fictional public activity location');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin
  perform public.review_submission('organization','11111111-1111-4111-8111-111111111111','approved','Test');
  raise exception 'Volunteer reviewed organization';
 exception when insufficient_privilege then null; end;
 begin
  perform public.dashboard_metrics('admin',null);
  raise exception 'Volunteer accessed admin metrics';
 exception when insufficient_privilege then null; end;
 begin
  perform public.dashboard_metrics('organization','11111111-1111-4111-8111-111111111111');
  raise exception 'Volunteer accessed other organization metrics';
 exception when insufficient_privilege then null; end;
 if (public.dashboard_metrics('volunteer',null)->>'certificates')::int<>0 then raise exception 'Unexpected volunteer certificate count'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if (public.dashboard_metrics('admin',null)->>'pending_organizations')::int<>1 then raise exception 'Pending organization count incorrect'; end if;
 begin
  perform public.review_submission('suggestion','22222222-2222-4222-8222-222222222222','rejected','');
  raise exception 'Missing rejection reason accepted';
 exception when others then if sqlerrm<>'Enter a rejection reason' then raise; end if; end;
end $$;
select public.review_submission('organization','11111111-1111-4111-8111-111111111111','approved','Verified test organization');
select public.review_submission('suggestion','22222222-2222-4222-8222-222222222222','rejected','Unsuitable example location');
do $$ begin
 if (select count(*) from public.review_history)<>2 then raise exception 'Missing audit entries'; end if;
 if (select count(*) from public.review_history where note='Verified test organization' and decision='approved')<>1 then raise exception 'Approval note missing'; end if;
 if (public.dashboard_metrics('admin',null)->>'organizations')::int<>1 then raise exception 'Approved count incorrect'; end if;
 begin
  delete from public.review_history;
  raise exception 'Audit history editable';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 if (select count(*) from public.review_history)<>0 then raise exception 'Audit history leaked'; end if;
 if (public.dashboard_metrics('organization','11111111-1111-4111-8111-111111111111')->>'completed_events')::int<>0 then raise exception 'Unexpected completed count'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 begin
  perform public.dashboard_metrics('volunteer',null);
  raise exception 'Anonymous metrics accessible';
 exception when insufficient_privilege then null; end;
end $$;
rollback;
