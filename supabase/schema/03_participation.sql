-- Development schema draft; apply after 01 and 02 in an isolated database.
begin;
create schema if not exists eclean_private;
revoke all on schema eclean_private from public, anon, authenticated;
grant usage on schema eclean_private to authenticated;
alter table public.events add unique(id,organization_id);
create table public.event_registrations (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null,
 organization_id uuid not null,
 user_id uuid not null references auth.users(id) on delete restrict,
 volunteer_name text not null check(char_length(trim(volunteer_name)) between 2 and 100),
 status text not null default 'registered' check(status in ('registered','withdrawn')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(event_id,user_id),
 foreign key(event_id,organization_id) references public.events(id,organization_id) on delete restrict
);
create index registration_user_idx on public.event_registrations(user_id);
create index registration_org_idx on public.event_registrations(organization_id);
alter table public.event_registrations enable row level security;
revoke all on public.event_registrations from public,anon,authenticated;
grant select on public.event_registrations to authenticated;
create policy registration_read on public.event_registrations for select to authenticated using (
 user_id=(select auth.uid()) or public.can_manage_org(organization_id)
);
-- Registered or formerly registered users retain access to their own event history,
-- even when a new schedule is pending review.
create policy participant_event_read on public.events for select to authenticated using (
 exists(select 1 from public.event_registrations r where r.event_id=events.id and r.user_id=(select auth.uid()))
);

-- Privileged implementation lives outside exposed schemas. It only acts for auth.uid().
-- A row lock serializes registration with capacity checks and event state changes.
create function eclean_private.set_registration(p_event uuid,p_join boolean) returns text
language plpgsql security definer set search_path='' as $$
declare
 v_uid uuid:=auth.uid();
 v_event public.events%rowtype;
 v_existing text;
 v_name text;
begin
 if v_uid is null or p_join is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into v_event from public.events where id=p_event for update;
 if not found then raise exception 'Event unavailable'; end if;
 select status into v_existing from public.event_registrations where event_id=p_event and user_id=v_uid;
 if not p_join then
   if v_existing is null then raise exception 'No registration found'; end if;
   if v_existing='withdrawn' then return 'withdrawn'; end if;
   if v_event.starts_at<=now() and v_event.lifecycle_status<>'canceled' then raise exception 'Event has already started'; end if;
   update public.event_registrations set status='withdrawn',updated_at=now() where event_id=p_event and user_id=v_uid;
   return 'withdrawn';
 end if;
 if v_event.review_status<>'approved' or v_event.lifecycle_status<>'scheduled' or v_event.starts_at<=now()
 or not exists(select 1 from public.organizations o where o.id=v_event.organization_id and o.review_status='approved')
 then raise exception 'Event is not open for registration'; end if;
 if v_existing='registered' then return 'registered'; end if;
 select trim(display_name) into v_name from public.profiles where id=v_uid;
 if v_name is null then raise exception 'Save your individual profile before registering'; end if;
 if (select count(*) from public.event_registrations where event_id=p_event and status='registered')>=v_event.capacity
 then raise exception 'Event is full'; end if;
 insert into public.event_registrations(event_id,organization_id,user_id,volunteer_name)
 values(p_event,v_event.organization_id,v_uid,v_name)
 on conflict(event_id,user_id) do update set status='registered',volunteer_name=excluded.volunteer_name,updated_at=now();
 return 'registered';
end $$;
revoke all on function eclean_private.set_registration(uuid,boolean) from public,anon,authenticated;
grant execute on function eclean_private.set_registration(uuid,boolean) to authenticated;
create function public.set_event_registration(p_event uuid,p_join boolean) returns text
language sql security invoker set search_path='' as $$
 select eclean_private.set_registration(p_event,p_join)
$$;
revoke all on function public.set_event_registration(uuid,boolean) from public,anon,authenticated;
grant execute on function public.set_event_registration(uuid,boolean) to authenticated;

create table public.announcements (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null,
 organization_id uuid not null,
 author_id uuid not null default auth.uid() references auth.users(id) on delete restrict,
 message text not null check(char_length(trim(message)) between 3 and 1500),
 created_at timestamptz not null default now(),
 foreign key(event_id,organization_id) references public.events(id,organization_id) on delete restrict
);
create index announcement_event_idx on public.announcements(event_id);
alter table public.announcements enable row level security;
revoke all on public.announcements from public,anon,authenticated;
grant select,insert(event_id,organization_id,message) on public.announcements to authenticated;
create policy announcement_read on public.announcements for select to authenticated using (
 public.can_manage_org(organization_id) or exists(select 1 from public.event_registrations r where r.event_id=announcements.event_id and r.user_id=(select auth.uid()) and r.status='registered')
);
create policy announcement_create on public.announcements for insert to authenticated with check(
 author_id=(select auth.uid()) and public.can_manage_org(organization_id) and exists(select 1 from public.events e where e.id=event_id and e.review_status='approved' and e.lifecycle_status='scheduled')
);

create table public.event_updates (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null,
 organization_id uuid not null,
 update_type text not null check(update_type in ('canceled','rescheduled','approved','rejected')),
 starts_at timestamptz not null,
 ends_at timestamptz not null,
 created_at timestamptz not null default now(),
 foreign key(event_id,organization_id) references public.events(id,organization_id) on delete restrict
);
create index event_updates_event_idx on public.event_updates(event_id);
alter table public.event_updates enable row level security;
revoke all on public.event_updates from public,anon,authenticated;
grant select on public.event_updates to authenticated;
create policy updates_read on public.event_updates for select to authenticated using(
 public.can_manage_org(organization_id) or exists(select 1 from public.event_registrations r where r.event_id=event_updates.event_id and r.user_id=(select auth.uid()) and r.status='registered')
);
create function eclean_private.record_event_update() returns trigger language plpgsql security definer set search_path='' as $$
declare v_type text;
begin
 if new.lifecycle_status='canceled' and old.lifecycle_status<>new.lifecycle_status then v_type:='canceled';
 elsif old.starts_at<>new.starts_at or old.ends_at<>new.ends_at then v_type:='rescheduled';
 elsif old.review_status<>new.review_status and new.review_status in ('approved','rejected') then v_type:=new.review_status;
 end if;
 if v_type is not null then
 insert into public.event_updates(event_id,organization_id,update_type,starts_at,ends_at) values(new.id,new.organization_id,v_type,new.starts_at,new.ends_at);
 end if;
 return new;
end $$;
revoke all on function eclean_private.record_event_update() from public,anon,authenticated;
create trigger record_event_update after update on public.events for each row execute function eclean_private.record_event_update();

create table public.location_suggestions (
 id uuid primary key default gen_random_uuid(),
 submitted_by uuid not null default auth.uid() references auth.users(id) on delete restrict,
 location text not null check(char_length(trim(location)) between 3 and 250),
 category text not null check(category in ('Cleanup drive','Tree planting','Recycling campaign','Other environmental activity')),
 description text not null check(char_length(trim(description)) between 10 and 1500),
 review_status text not null default 'pending' check(review_status in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
alter table public.location_suggestions enable row level security;
revoke all on public.location_suggestions from public,anon,authenticated;
-- The identity of a suggestion author is not exposed to other volunteers.
grant select(id,location,category,description,review_status,created_at),insert(location,category,description),update(review_status) on public.location_suggestions to authenticated;
create policy suggestion_read on public.location_suggestions for select to authenticated using(
 submitted_by=(select auth.uid()) or review_status='approved' or public.is_eclean_admin()
);
create policy suggestion_create on public.location_suggestions for insert to authenticated with check(
 submitted_by=(select auth.uid()) and review_status='pending'
);
create policy suggestion_review on public.location_suggestions for update to authenticated using(
 review_status='pending' and public.is_eclean_admin()
) with check(review_status in ('approved','rejected') and public.is_eclean_admin());
commit;
