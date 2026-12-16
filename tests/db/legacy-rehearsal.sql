\set ON_ERROR_STOP on
-- Refuse non-fixture databases. Roll back the exact candidates and all new rows.
begin;
do $$ begin
  if current_database() <> 'eclean_test' or
    (select count(*) from information_schema.columns where table_schema='auth' and table_name='users') <> 1
  then raise exception 'Requires disposable bootstrap.sql fixtures'; end if;
end $$;
insert into public.profiles(id,display_name)
select id,'Legacy volunteer' from auth.users;
insert into public.organizations(created_by,name,description,review_status)
values ('00000000-0000-4000-8000-000000000001','Demo association','An earlier host group','approved')
returning id as org \gset
insert into public.events(creator_id,organization_id,category,title,description,location,starts_at,ends_at,
  capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
select '00000000-0000-4000-8000-000000000001',group_id,'Cleanup drive','Older cleanup',
  'Fictional cleanup','Public meeting point',now()+interval '1 day',now()+interval '25 hours',
  5,'Gloves','Legacy meeting text',true,repeat(E'\n',12),'Recovery center','approved'
from (values (null::uuid), (:'org'::uuid)) q(group_id);
insert into public.event_registrations(event_id,organization_id,user_id,volunteer_name,status)
select id,organization_id,'00000000-0000-4000-8000-000000000002','Legacy volunteer',
  case when organization_id is null then 'registered' else 'withdrawn' end from public.events;
insert into public.review_history(target_type,target_id,target_label,reviewer_id,decision,note)
values ('organization',:'org','Demo association','00000000-0000-4000-8000-000000000003','approved','Internal historical note');
create temporary view legacy_data as
  select 'event' as kind,to_jsonb(e) as row_data from public.events e
  union all select 'registration',to_jsonb(r) from public.event_registrations r
  union all select 'organization',to_jsonb(o) from public.organizations o
  union all select 'profile',to_jsonb(p) from public.profiles p
  union all select 'history',to_jsonb(h) from public.review_history h;
create temporary table snapshot as select * from legacy_data;
create function pg_temp.assert_legacy() returns void language plpgsql as $$
begin
  if exists ((table snapshot except all table legacy_data) union all
             (table legacy_data except all table snapshot))
  then raise exception 'Legacy rows changed'; end if;
end $$;
\ir ../../supabase/candidates/20261213181500_eclean_10_review_availability.sql
select pg_temp.assert_legacy();
\ir ../../supabase/candidates/20261215132000_eclean_11_host_feedback.sql
\ir ../../supabase/candidates/20261215132500_eclean_12_location_evidence.sql
select pg_temp.assert_legacy();
do $$ begin
  if exists (select from public.submission_feedback) then raise exception 'Shared old notes'; end if;
end $$;
rollback;
