-- Individual event hosting while preserving organization-hosted events.
-- organization_id is NULL only for events hosted by an individual creator_id.

alter table public.events alter column organization_id drop not null;
alter table public.event_registrations alter column organization_id drop not null;
alter table public.announcements alter column organization_id drop not null;
alter table public.event_updates alter column organization_id drop not null;

-- Keep event referential integrity when the composite organization key is NULL.
alter table public.event_registrations
  add constraint event_registrations_event_id_fkey
  foreign key (event_id) references public.events(id) on delete restrict;
alter table public.announcements
  add constraint announcements_event_id_fkey
  foreign key (event_id) references public.events(id) on delete restrict;
alter table public.event_updates
  add constraint event_updates_event_id_fkey
  foreign key (event_id) references public.events(id) on delete restrict;

-- This private SECURITY DEFINER helper avoids recursive RLS evaluation on events.
-- It only returns whether auth.uid() owns an individual event or manages its approved organization.
create function eclean_private.can_manage_event(p_event uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists (
    select 1
    from public.events e
    where e.id=p_event
      and (
        (e.organization_id is null and e.creator_id=auth.uid())
        or (
          e.organization_id is not null
          and exists (
            select 1 from public.organizations o
            where o.id=e.organization_id and o.review_status='approved'
              and (
                o.created_by=auth.uid()
                or exists (
                  select 1 from public.organization_members m
                  where m.organization_id=o.id and m.user_id=auth.uid() and m.role='organizer'
                )
              )
          )
        )
      )
  )
$$;
revoke all on function eclean_private.can_manage_event(uuid) from public,anon,authenticated;
grant execute on function eclean_private.can_manage_event(uuid) to authenticated;

drop policy public_events on public.events;
create policy public_events on public.events for select to anon,authenticated using (
  review_status='approved'
  and (
    organization_id is null
    or exists(select 1 from public.organizations o where o.id=organization_id and o.review_status='approved')
  )
);

drop policy staff_events on public.events;
create policy staff_events on public.events for select to authenticated using (
  (organization_id is null and creator_id=(select auth.uid()))
  or eclean_private.can_manage_event(id)
  or public.is_eclean_admin()
);

drop policy submit_event on public.events;
-- creator_id is not client-writable; its column default is auth.uid().
-- NULL organization_id denotes an individual host; non-NULL requires an approved organization manager.
create policy submit_event on public.events for insert to authenticated with check (
  (organization_id is null or public.can_manage_org(organization_id))
  and review_status='pending'
  and lifecycle_status='scheduled'
  and starts_at>now()
);

drop policy change_event on public.events;
create policy change_event on public.events for update to authenticated using (
  eclean_private.can_manage_event(id) or public.is_eclean_admin()
) with check (
  eclean_private.can_manage_event(id) or public.is_eclean_admin()
);

create or replace function public.guard_event_change() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if old.lifecycle_status in ('canceled','completed') then
    raise exception 'Canceled or completed events cannot be changed' using errcode='42501';
  end if;
  if public.is_eclean_admin() and not eclean_private.can_manage_event(old.id)
     and old.review_status='pending' and new.review_status in ('approved','rejected')
     and new.lifecycle_status=old.lifecycle_status and new.starts_at=old.starts_at and new.ends_at=old.ends_at then
    if new.review_status='approved' and new.starts_at<=now() then
      raise exception 'Cannot approve an event that has already started' using errcode='42501';
    end if;
    return new;
  end if;
  if eclean_private.can_manage_event(old.id) then
    if new.lifecycle_status='completed' and old.lifecycle_status='scheduled' and old.review_status='approved'
      and new.review_status=old.review_status and new.starts_at=old.starts_at and new.ends_at=old.ends_at
      and old.ends_at<=now() and exists(select 1 from public.event_outcomes o where o.event_id=old.id) then
      return new;
    end if;
    if new.lifecycle_status='canceled' and new.review_status=old.review_status
      and new.starts_at=old.starts_at and new.ends_at=old.ends_at then
      return new;
    end if;
    if new.lifecycle_status='scheduled' and new.review_status='pending'
      and new.starts_at>now() and (new.starts_at<>old.starts_at or new.ends_at<>old.ends_at)
      and old.starts_at>now() then
      return new;
    end if;
  end if;
  raise exception 'Invalid or unauthorized event change' using errcode='42501';
end
$$;

drop policy registration_read on public.event_registrations;
create policy registration_read on public.event_registrations for select to authenticated using (
  user_id=(select auth.uid()) or eclean_private.can_manage_event(event_id)
);

create or replace function eclean_private.set_registration(p_event uuid,p_join boolean) returns text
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
    or (v_event.organization_id is not null and not exists(
      select 1 from public.organizations o where o.id=v_event.organization_id and o.review_status='approved'
    ))
  then raise exception 'Event is not open for registration'; end if;
  if v_existing='registered' then return 'registered'; end if;
  select trim(display_name) into v_name from public.profiles where id=v_uid;
  if v_name is null then raise exception 'Save your individual profile before registering'; end if;
  if (select count(*) from public.event_registrations where event_id=p_event and status='registered')>=v_event.capacity
  then raise exception 'Event is full'; end if;
  insert into public.event_registrations(event_id,organization_id,user_id,volunteer_name)
  values(p_event,v_event.organization_id,v_uid,v_name)
  on conflict(event_id,user_id) do update
    set status='registered',volunteer_name=excluded.volunteer_name,updated_at=now();
  return 'registered';
end
$$;

-- Derive the announcement's organization from its event; clients cannot spoof this field.
create function eclean_private.assign_announcement_organization() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select e.organization_id into new.organization_id
  from public.events e where e.id=new.event_id;
  if not found then raise exception 'Event unavailable'; end if;
  return new;
end
$$;
revoke all on function eclean_private.assign_announcement_organization() from public,anon,authenticated;
create trigger assign_announcement_organization
before insert on public.announcements
for each row execute function eclean_private.assign_announcement_organization();
revoke insert (organization_id) on public.announcements from authenticated;
grant insert (event_id,message) on public.announcements to authenticated;

drop policy announcement_read on public.announcements;
create policy announcement_read on public.announcements for select to authenticated using (
  eclean_private.can_manage_event(event_id)
  or exists(
    select 1 from public.event_registrations r
    where r.event_id=announcements.event_id and r.user_id=(select auth.uid()) and r.status='registered'
  )
);
drop policy announcement_create on public.announcements;
create policy announcement_create on public.announcements for insert to authenticated with check (
  author_id=(select auth.uid())
  and eclean_private.can_manage_event(event_id)
  and exists(
    select 1 from public.events e
    where e.id=announcements.event_id and e.review_status='approved' and e.lifecycle_status='scheduled'
  )
);

drop policy updates_read on public.event_updates;
create policy updates_read on public.event_updates for select to authenticated using (
  eclean_private.can_manage_event(event_id)
  or exists(
    select 1 from public.event_registrations r
    where r.event_id=event_updates.event_id and r.user_id=(select auth.uid()) and r.status='registered'
  )
);

drop policy outcome_read on public.event_outcomes;
create policy outcome_read on public.event_outcomes for select to authenticated using (
  eclean_private.can_manage_event(event_id)
  or exists(
    select 1 from public.event_registrations r
    where r.event_id=event_outcomes.event_id and r.user_id=(select auth.uid()) and r.status='registered'
  )
);

create or replace function eclean_private.record_attendance(p_registration uuid,p_status text,p_minutes integer) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_reg public.event_registrations%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  select * into v_reg from public.event_registrations where id=p_registration;
  if not found then raise exception 'Registration unavailable' using errcode='42501'; end if;
  select * into v_event from public.events where id=v_reg.event_id for update;
  if not eclean_private.can_manage_event(v_event.id) then raise exception 'Not authorized' using errcode='42501'; end if;
  select * into v_reg from public.event_registrations where id=p_registration;
  if v_reg.status<>'registered' or v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now()
  then raise exception 'Attendance is available after an approved event ends, before completion'; end if;
  if p_status is null or p_status not in ('present','absent')
    or (p_status='present' and p_minutes is not null and (p_minutes<=0 or p_minutes>least(10080,floor(extract(epoch from (v_event.ends_at-v_event.starts_at))/60))))
    or (p_status='absent' and p_minutes is distinct from 0)
  then raise exception 'Invalid attendance or service minutes'; end if;
  insert into public.attendance(registration_id,status,service_minutes,recorded_by)
  values(p_registration,p_status,p_minutes,auth.uid())
  on conflict(registration_id) do update
    set status=excluded.status,service_minutes=excluded.service_minutes,recorded_by=excluded.recorded_by,recorded_at=now();
end
$$;

create or replace function eclean_private.complete_event_options(
  p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean,p_issue_certificates boolean
) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_before text; v_after text;
begin
  if p_issue_certificates is null then raise exception 'Choose whether to issue certificates'; end if;
  if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
  select * into v_event from public.events where id=p_event for update;
  if not found or not eclean_private.can_manage_event(v_event.id) then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  if v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now()
  then raise exception 'Event is not ready for completion'; end if;
  if exists(
    select 1 from public.event_registrations r
    where r.event_id=p_event and r.status='registered'
      and not exists(select 1 from public.attendance a where a.registration_id=r.id)
  ) then raise exception 'Record attendance for all registered volunteers first'; end if;
  select name into v_before from storage.objects
  where bucket_id='eclean-event-evidence' and name=p_event::text||'/before';
  select name into v_after from storage.objects
  where bucket_id='eclean-event-evidence' and name=p_event::text||'/after';
  if (v_before is not null or v_after is not null) and p_consent is distinct from true
  then raise exception 'Confirm photo sharing consent before completion'; end if;
  if (v_before is not null and nullif(trim(p_before),'') is not null)
    or (v_after is not null and nullif(trim(p_after),'') is not null)
  then raise exception 'Remove the draft photo before using an external link'; end if;
  insert into public.event_outcomes(
    event_id,summary,before_photo_url,after_photo_url,media_consent_confirmed,completed_by,before_photo_path,after_photo_path
  ) values(
    p_event,trim(p_summary),nullif(trim(p_before),''),nullif(trim(p_after),''),coalesce(p_consent,false),auth.uid(),v_before,v_after
  );
  if p_issue_certificates then
    insert into public.certificates(registration_id)
    select r.id from public.event_registrations r
    join public.attendance a on a.registration_id=r.id
    where r.event_id=p_event and r.status='registered' and a.status='present';
  end if;
  update public.events set lifecycle_status='completed' where id=p_event;
end
$$;

create or replace function eclean_private.can_write_event_photo(p_name text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare v_event public.events%rowtype;
begin
  if auth.uid() is null then return false; end if;
  if p_name is null or p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(before|after)$'
  then return false; end if;
  select * into v_event from public.events
  where id=split_part(p_name,'/',1)::uuid for update;
  if not found or not eclean_private.can_manage_event(v_event.id) then return false; end if;
  return v_event.review_status='approved' and v_event.lifecycle_status='scheduled' and v_event.ends_at<=now();
end
$$;
revoke all on function eclean_private.can_write_event_photo(text) from public,anon,authenticated;
grant execute on function eclean_private.can_write_event_photo(text) to authenticated;

drop policy eclean_evidence_read on storage.objects;
create policy eclean_evidence_read on storage.objects for select to authenticated using (
  bucket_id='eclean-event-evidence'
  and (
    exists(
      select 1 from public.events e
      where (storage.objects.name=e.id::text||'/before' or storage.objects.name=e.id::text||'/after')
        and eclean_private.can_manage_event(e.id)
    )
    or exists(
      select 1 from public.event_outcomes o
      join public.events e on e.id=o.event_id
      join public.event_registrations r on r.event_id=e.id
      where (storage.objects.name=o.before_photo_path or storage.objects.name=o.after_photo_path)
        and o.media_consent_confirmed and e.lifecycle_status='completed'
        and r.user_id=(select auth.uid()) and r.status='registered'
    )
  )
);
