-- Optional participation records; retain old finalize RPC compatibility.
alter table public.attendance alter column service_minutes drop not null;
alter table public.attendance drop constraint attendance_check;
alter table public.attendance add constraint attendance_check check(
 (status='absent' and service_minutes is not null and service_minutes=0)
 or (status='present' and (service_minutes is null or service_minutes>0))
);
create or replace function eclean_private.record_attendance(p_registration uuid,p_status text,p_minutes integer) returns void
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
 if p_status is null or p_status not in ('present','absent')
 or (p_status='present' and p_minutes is not null and (p_minutes<=0 or p_minutes>least(10080,floor(extract(epoch from (v_event.ends_at-v_event.starts_at))/60))))
 or (p_status='absent' and p_minutes is distinct from 0) then raise exception 'Invalid attendance or service minutes'; end if;
 insert into public.attendance(registration_id,status,service_minutes,recorded_by) values(p_registration,p_status,p_minutes,auth.uid())
 on conflict(registration_id) do update set status=excluded.status,service_minutes=excluded.service_minutes,recorded_by=excluded.recorded_by,recorded_at=now();
end $$;
create function eclean_private.complete_event_options(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean,p_issue_certificates boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype;
begin
 if p_issue_certificates is null then raise exception 'Choose whether to issue certificates'; end if;
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into v_event from public.events where id=p_event for update;
 if not found or not public.can_manage_org(v_event.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now() then raise exception 'Event is not ready for completion'; end if;
 if exists(select 1 from public.event_registrations r where r.event_id=p_event and r.status='registered' and not exists(select 1 from public.attendance a where a.registration_id=r.id))
 then raise exception 'Record attendance for all registered volunteers first'; end if;
 insert into public.event_outcomes(event_id,summary,before_photo_url,after_photo_url,media_consent_confirmed,completed_by)
 values(p_event,trim(p_summary),nullif(trim(p_before),''),nullif(trim(p_after),''),coalesce(p_consent,false),auth.uid());
 if p_issue_certificates then
 insert into public.certificates(registration_id)
 select r.id from public.event_registrations r join public.attendance a on a.registration_id=r.id where r.event_id=p_event and r.status='registered' and a.status='present';
 end if;
 update public.events set lifecycle_status='completed' where id=p_event;
end $$;

revoke all on function eclean_private.complete_event_options(uuid,text,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function eclean_private.complete_event_options(uuid,text,text,text,boolean,boolean) to authenticated;
-- Preserve legacy clients, which explicitly used the old auto-issue behavior.
create or replace function eclean_private.complete_event(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean) returns void
language sql security definer set search_path='' as $$
 select eclean_private.complete_event_options(p_event,p_summary,p_before,p_after,p_consent,true)
$$;
create function public.finalize_event_with_options(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean,p_issue_certificates boolean) returns void
language sql security invoker set search_path='' as $$
 select eclean_private.complete_event_options(p_event,p_summary,p_before,p_after,p_consent,p_issue_certificates)
$$;
revoke all on function public.finalize_event_with_options(uuid,text,text,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.finalize_event_with_options(uuid,text,text,text,boolean,boolean) to authenticated;
