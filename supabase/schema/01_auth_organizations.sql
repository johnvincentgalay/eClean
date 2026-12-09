-- Development schema draft; not an applied migration.
begin;
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  display_name text not null check (char_length(trim(display_name)) between 2 and 100),
  created_at timestamptz not null default now()
);
create table public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict default auth.uid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  description text not null check (char_length(trim(description)) between 10 and 1500),
  review_status text not null default 'pending' check (review_status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','organizer')),
  created_at timestamptz not null default now(),
  primary key (organization_id,user_id)
);
create index organization_members_user_idx on public.organization_members(user_id);
create index organizations_owner_idx on public.organizations(created_by);
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;

revoke all on public.profiles, public.platform_admins, public.organizations, public.organization_members from public, anon, authenticated;
grant select, insert (display_name), update (display_name) on public.profiles to authenticated;
grant select on public.platform_admins to authenticated;
grant select (id,name,description,review_status,created_at) on public.organizations to anon;
grant select on public.organizations to authenticated;
grant insert (name,description), update (review_status) on public.organizations to authenticated;
grant select, insert (organization_id,user_id,role), update (role), delete on public.organization_members to authenticated;

create policy profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy profile_create on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profile_edit on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy admin_self_read on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));
create policy public_approved_orgs on public.organizations for select to anon, authenticated using (review_status = 'approved');
create policy own_orgs on public.organizations for select to authenticated using (created_by = (select auth.uid()));
create policy admin_orgs on public.organizations for select to authenticated using (
  exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()))
);
create policy submit_org on public.organizations for insert to authenticated with check (
  created_by = (select auth.uid()) and review_status = 'pending'
);
create policy admin_review_org on public.organizations for update to authenticated using (
  review_status = 'pending' and exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()))
) with check (
  review_status in ('approved','rejected') and exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()))
);
-- Owner is represented by organizations.created_by; membership rows are only additional members.
-- No recursive policies: organization visibility never depends on organization_members.
create policy read_members on public.organization_members for select to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.organizations o where o.id = organization_id and o.created_by = (select auth.uid())
  )
);
create policy add_members on public.organization_members for insert to authenticated with check (
  exists (select 1 from public.organizations o where o.id = organization_id
    and o.created_by = (select auth.uid()) and o.review_status = 'approved' and o.created_by <> user_id)
);
create policy edit_member_role on public.organization_members for update to authenticated using (
  exists (select 1 from public.organizations o where o.id = organization_id
    and o.created_by = (select auth.uid()) and o.review_status = 'approved')
) with check (
  exists (select 1 from public.organizations o where o.id = organization_id
    and o.created_by = (select auth.uid()) and o.review_status = 'approved' and o.created_by <> user_id)
);
create policy remove_members on public.organization_members for delete to authenticated using (
  user_id = (select auth.uid()) or exists (
    select 1 from public.organizations o where o.id = organization_id and o.created_by = (select auth.uid())
  )
);
commit;
