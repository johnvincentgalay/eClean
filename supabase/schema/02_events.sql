-- Development schema draft. Apply after 01_auth_organizations.sql on an isolated database.
begin;
create table public.events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  creator_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
  category text not null check(category in ('Cleanup drive','Tree planting','Recycling campaign','Other environmental activity')),
  title text not null check(char_length(trim(title)) between 3 and 150),
  description text not null check(char_length(trim(description)) between 10 and 2000),
  location text not null check(char_length(trim(location)) between 3 and 250),
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at > starts_at),
  capacity integer not null check(capacity between 1 and 10000),
  supplies text not null check(char_length(trim(supplies)) between 3 and 1500),
  participant_instructions text not null check(char_length(trim(participant_instructions)) between 3 and 1500),
  permission_confirmed boolean not null check(permission_confirmed),
  safety_plan text not null check(char_length(trim(safety_plan)) between 10 and 1500),
  waste_handover_plan text not null check(char_length(trim(waste_handover_plan)) between 3 and 1500),
  review_status text not null default 'pending' check(review_status in ('pending','approved','rejected')),
  lifecycle_status text not null default 'scheduled' check(lifecycle_status in ('scheduled','canceled')),
  created_at timestamptz not null default now()
);
create index events_org_idx on public.events(organization_id);
create index events_public_idx on public.events(review_status,lifecycle_status,starts_at);
-- Fields in this table are public-facing once approved. Never enter private addresses,
-- participant contacts, medical details or confidential safety information.
alter table public.events enable row level security;
revoke all on public.events from public, anon, authenticated;
grant select on public.events to authenticated;
grant select(id,organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status,lifecycle_status,created_at) on public.events to anon;
grant insert(organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan),
update(starts_at,ends_at,review_status,lifecycle_status) on public.events to authenticated;

-- RLS-safe invoker functions; membership policies allow each user to read their own row.
create function public.can_manage_org(p_org uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and exists (
    select 1 from public.organizations o where o.id=p_org and o.review_status='approved'
    and (o.created_by=auth.uid() or exists (
      select 1 from public.organization_members m where m.organization_id=o.id
        and m.user_id=auth.uid() and m.role='organizer'))
  )
$$;
create function public.is_eclean_admin() returns boolean
language sql stable security invoker set search_path = '' as $$
  select auth.uid() is not null and exists(select 1 from public.platform_admins where user_id=auth.uid())
$$;
revoke execute on function public.can_manage_org(uuid), public.is_eclean_admin() from public, anon;
grant execute on function public.can_manage_org(uuid), public.is_eclean_admin() to authenticated;

create policy public_events on public.events for select to anon,authenticated using (
  review_status='approved' and exists (
    select 1 from public.organizations o where o.id=organization_id and o.review_status='approved')
);
create policy staff_events on public.events for select to authenticated using (
  public.can_manage_org(organization_id) or public.is_eclean_admin()
);
create policy submit_event on public.events for insert to authenticated with check (
  public.can_manage_org(organization_id) and creator_id=auth.uid()
  and review_status='pending' and lifecycle_status='scheduled' and starts_at > now()
);
create policy change_event on public.events for update to authenticated using (
  public.can_manage_org(organization_id) or public.is_eclean_admin()
) with check (
  public.can_manage_org(organization_id) or public.is_eclean_admin()
);

-- A trigger enforces state transitions; an organizer cannot publish an event by editing status.
create function public.guard_event_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.lifecycle_status='canceled' then
    raise exception 'Canceled events cannot be changed' using errcode='42501';
  end if;
  if public.is_eclean_admin() and not public.can_manage_org(old.organization_id)
     and old.review_status='pending' and new.review_status in ('approved','rejected')
     and new.lifecycle_status=old.lifecycle_status and new.starts_at=old.starts_at and new.ends_at=old.ends_at then
    if new.review_status='approved' and new.starts_at <= now() then
      raise exception 'Cannot approve an event that has already started' using errcode='42501';
    end if;
    return new;
  end if;
  if public.can_manage_org(old.organization_id) then
    if new.lifecycle_status='canceled' and new.review_status=old.review_status
      and new.starts_at=old.starts_at and new.ends_at=old.ends_at then return new; end if;
    if new.lifecycle_status='scheduled' and new.review_status='pending'
      and new.starts_at>now() and (new.starts_at<>old.starts_at or new.ends_at<>old.ends_at)
      and old.starts_at>now() then return new; end if;
  end if;
  raise exception 'Invalid or unauthorized event change' using errcode='42501';
end
$$;
revoke execute on function public.guard_event_change() from public, anon, authenticated;
create trigger event_change_guard before update on public.events for each row execute function public.guard_event_change();
commit;
