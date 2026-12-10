-- Development schema draft; apply after 01–03 on an isolated database.
begin;
alter table public.events drop constraint events_lifecycle_status_check;
alter table public.events add constraint events_lifecycle_status_check check(lifecycle_status in ('scheduled','canceled','completed'));
alter table public.event_updates drop constraint event_updates_update_type_check;
alter table public.event_updates add constraint event_updates_update_type_check check(update_type in ('canceled','rescheduled','approved','rejected','completed'));

create table public.attendance (
 registration_id uuid primary key references public.event_registrations(id) on delete restrict,
 status text not null check(status in ('present','absent')),
 service_minutes integer not null check(service_minutes between 0 and 10080),
 recorded_by uuid not null references auth.users(id) on delete restrict,
 recorded_at timestamptz not null default now(),
 check((status='absent' and service_minutes=0) or (status='present' and service_minutes>0))
);
create table public.event_outcomes (
 event_id uuid primary key references public.events(id) on delete restrict,
 summary text not null check(char_length(trim(summary)) between 10 and 2000),
 before_photo_url text check(before_photo_url is null or (char_length(before_photo_url)<=2000 and before_photo_url ~ '^https://[^[:space:]]+$')),
 after_photo_url text check(after_photo_url is null or (char_length(after_photo_url)<=2000 and after_photo_url ~ '^https://[^[:space:]]+$')),
 media_consent_confirmed boolean not null default false,
 completed_by uuid not null references auth.users(id) on delete restrict,
 completed_at timestamptz not null default now(),
 check((before_photo_url is null and after_photo_url is null) or media_consent_confirmed)
);
create table public.certificates (
 id uuid primary key default gen_random_uuid(),
 registration_id uuid not null unique references public.event_registrations(id) on delete restrict,
 issued_at timestamptz not null default now()
);
alter table public.attendance enable row level security;
alter table public.event_outcomes enable row level security;
alter table public.certificates enable row level security;
revoke all on public.attendance,public.event_outcomes,public.certificates from public,anon,authenticated;
grant select on public.attendance,public.event_outcomes,public.certificates to authenticated;
create policy attendance_read on public.attendance for select to authenticated using (
 exists(select 1 from public.event_registrations r where r.id=attendance.registration_id)
);
create policy certificate_read on public.certificates for select to authenticated using (
 exists(select 1 from public.event_registrations r where r.id=certificates.registration_id)
);
create policy outcome_read on public.event_outcomes for select to authenticated using (
 exists(select 1 from public.events e where e.id=event_outcomes.event_id and public.can_manage_org(e.organization_id))
 or exists(select 1 from public.event_registrations r where r.event_id=event_outcomes.event_id and r.user_id=(select auth.uid()) and r.status='registered')
);
create or replace function public.guard_event_change() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if old.lifecycle_status in ('canceled','completed') then
    raise exception 'Canceled or completed events cannot be changed' using errcode='42501';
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
    if new.lifecycle_status='completed' and old.lifecycle_status='scheduled' and old.review_status='approved'
      and new.review_status=old.review_status and new.starts_at=old.starts_at and new.ends_at=old.ends_at
      and old.ends_at<=now() and exists(select 1 from public.event_outcomes o where o.event_id=old.id) then return new; end if;
    if new.lifecycle_status='canceled' and new.review_status=old.review_status
      and new.starts_at=old.starts_at and new.ends_at=old.ends_at then return new; end if;
    if new.lifecycle_status='scheduled' and new.review_status='pending'
      and new.starts_at>now() and (new.starts_at<>old.starts_at or new.ends_at<>old.ends_at)
      and old.starts_at>now() then return new; end if;
  end if;
  raise exception 'Invalid or unauthorized event change' using errcode='42501';
end
$$;

create or replace function eclean_private.record_event_update() returns trigger language plpgsql security definer set search_path='' as $$
declare v_type text;
begin
 if new.lifecycle_status='completed' and old.lifecycle_status<>new.lifecycle_status then v_type:='completed';
 elsif new.lifecycle_status='canceled' and old.lifecycle_status<>new.lifecycle_status then v_type:='canceled';
 elsif old.starts_at<>new.starts_at or old.ends_at<>new.ends_at then v_type:='rescheduled';
 elsif old.review_status<>new.review_status and new.review_status in ('approved','rejected') then v_type:=new.review_status;
 end if;
 if v_type is not null then
 insert into public.event_updates(event_id,organization_id,update_type,starts_at,ends_at) values(new.id,new.organization_id,v_type,new.starts_at,new.ends_at);
 end if;
 return new;
end $$;

-- Lock the event before recording attendance or finalizing; all registration changes
-- also lock this row. Completed reports and attendance are immutable through the API.
create function eclean_private.record_attendance(p_registration uuid,p_status text,p_minutes integer) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_reg public.event_registrations%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into v_reg from public.event_registrations where id=p_registration;
 if not found then raise exception 'Registration unavailable' using errcode='42501'; end if;
 select * into v_event from public.events where id=v_reg.event_id for update;
 if not public.can_manage_org(v_event.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 select * into v_reg from public.event_registrations where id=p_registration;
 if v_reg.status<>'registered' or v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now()
 then raise exception 'Attendance is available after an approved event ends, before completion'; end if;
 if p_status is null or p_minutes is null or p_status not in ('present','absent')
 or (p_status='present' and (p_minutes<=0 or p_minutes>least(10080,floor(extract(epoch from (v_event.ends_at-v_event.starts_at))/60))))
 or (p_status='absent' and p_minutes<>0) then raise exception 'Invalid attendance or service minutes'; end if;
 insert into public.attendance(registration_id,status,service_minutes,recorded_by) values(p_registration,p_status,p_minutes,auth.uid())
 on conflict(registration_id) do update set status=excluded.status,service_minutes=excluded.service_minutes,recorded_by=excluded.recorded_by,recorded_at=now();
end $$;
create function eclean_private.complete_event(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype;
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into v_event from public.events where id=p_event for update;
 if not found or not public.can_manage_org(v_event.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now() then raise exception 'Event is not ready for completion'; end if;
 if exists(select 1 from public.event_registrations r where r.event_id=p_event and r.status='registered' and not exists(select 1 from public.attendance a where a.registration_id=r.id))
 then raise exception 'Record attendance for all registered volunteers first'; end if;
 insert into public.event_outcomes(event_id,summary,before_photo_url,after_photo_url,media_consent_confirmed,completed_by)
 values(p_event,trim(p_summary),nullif(trim(p_before),''),nullif(trim(p_after),''),coalesce(p_consent,false),auth.uid());
 insert into public.certificates(registration_id)
 select r.id from public.event_registrations r join public.attendance a on a.registration_id=r.id where r.event_id=p_event and r.status='registered' and a.status='present';
 update public.events set lifecycle_status='completed' where id=p_event;
end $$;
revoke all on function eclean_private.record_attendance(uuid,text,integer),eclean_private.complete_event(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function eclean_private.record_attendance(uuid,text,integer),eclean_private.complete_event(uuid,text,text,text,boolean) to authenticated;
create function public.record_event_attendance(p_registration uuid,p_status text,p_minutes integer) returns void
language sql security invoker set search_path='' as $$ select eclean_private.record_attendance(p_registration,p_status,p_minutes) $$;
create function public.finalize_event(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean) returns void
language sql security invoker set search_path='' as $$ select eclean_private.complete_event(p_event,p_summary,p_before,p_after,p_consent) $$;
revoke all on function public.record_event_attendance(uuid,text,integer),public.finalize_event(uuid,text,text,text,boolean) from public,anon,authenticated;
grant execute on function public.record_event_attendance(uuid,text,integer),public.finalize_event(uuid,text,text,text,boolean) to authenticated;
commit;
