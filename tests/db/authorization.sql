\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.profiles(display_name) values ('Owner');
insert into public.organizations(name,description) values ('Example group','A fictional environmental organization');
do $$ begin
  if (select count(*) from public.organizations) <> 1 then raise exception 'owner cannot see pending organization'; end if;
  update public.organizations set review_status='approved';
  if found then raise exception 'owner approved their own organization'; end if;
  begin
    insert into public.platform_admins values ('00000000-0000-4000-8000-000000000001');
    raise exception 'self promotion allowed';
  exception when insufficient_privilege then null; end;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  if (select count(id) from public.organizations) <> 0 then raise exception 'pending organization publicly visible'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from public.organizations) <> 0 then raise exception 'unrelated account sees pending'; end if;
  if (select count(*) from public.profiles) <> 0 then raise exception 'private profile leaked'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
update public.organizations set review_status='approved';
do $$ begin
  if (select count(*) from public.organizations where review_status='approved') <> 1 then raise exception 'admin review failed'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  if (select count(id) from public.organizations) <> 1 then raise exception 'approved organization not visible'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.organization_members(organization_id,user_id,role)
select id,'00000000-0000-4000-8000-000000000002','member' from public.organizations;
update public.organization_members set role='organizer';
do $$ begin
  if (select count(*) from public.organization_members where role='organizer') <> 1 then raise exception 'owner role update failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
  if (select count(*) from public.organization_members) <> 0 then raise exception 'membership leaked'; end if;
  begin
    insert into public.organization_members(organization_id,user_id,role)
      select id,'00000000-0000-4000-8000-000000000003','organizer' from public.organizations;
    raise exception 'unrelated membership insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
  if (select count(*) from public.organization_members) <> 1 then raise exception 'member cannot see own membership'; end if;
  update public.organization_members set role='member';
  if found then raise exception 'member changed own role'; end if;
end $$;
delete from public.organization_members;
do $$ begin
  if (select count(*) from public.organization_members) <> 0 then raise exception 'member cannot leave'; end if;
end $$;
rollback;
