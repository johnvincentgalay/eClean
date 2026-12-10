-- Private event evidence; two fixed slots per event, no public URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('eclean-event-evidence','eclean-event-evidence',false,5242880,array['image/jpeg','image/png','image/webp']);

alter table public.event_outcomes add column before_photo_path text, add column after_photo_path text;
alter table public.event_outcomes add constraint outcome_private_media_check check(
 (before_photo_path is null or before_photo_path=event_id::text||'/before')
 and (after_photo_path is null or after_photo_path=event_id::text||'/after')
 and ((before_photo_path is null and after_photo_path is null) or media_consent_confirmed)
);

-- Serialize object metadata mutations with completion on the event row.
create function eclean_private.can_write_event_photo(p_name text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
declare v_event public.events%rowtype;
begin
 if auth.uid() is null then return false; end if;
 if p_name is null or p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/(before|after)$' then return false; end if;
 select * into v_event from public.events where id=split_part(p_name,'/',1)::uuid and public.can_manage_org(organization_id) for update;
 if not found or not public.can_manage_org(v_event.organization_id) then return false; end if;
 return v_event.review_status='approved' and v_event.lifecycle_status='scheduled' and v_event.ends_at<=now();
end $$;
revoke all on function eclean_private.can_write_event_photo(text) from public,anon,authenticated;
grant execute on function eclean_private.can_write_event_photo(text) to authenticated;

create policy eclean_evidence_insert on storage.objects for insert to authenticated
with check(bucket_id='eclean-event-evidence' and eclean_private.can_write_event_photo(name));
create policy eclean_evidence_delete on storage.objects for delete to authenticated
using(bucket_id='eclean-event-evidence' and eclean_private.can_write_event_photo(name));
-- No UPDATE policy: replacing requires an explicit removal before completion.
create policy eclean_evidence_read on storage.objects for select to authenticated using(
 bucket_id='eclean-event-evidence' and (
  exists(select 1 from public.events e where (storage.objects.name=e.id::text||'/before' or storage.objects.name=e.id::text||'/after')
   and public.can_manage_org(e.organization_id))
  or exists(select 1 from public.event_outcomes o join public.events e on e.id=o.event_id
   join public.event_registrations r on r.event_id=e.id
   where (storage.objects.name=o.before_photo_path or storage.objects.name=o.after_photo_path)
    and o.media_consent_confirmed and e.lifecycle_status='completed'
    and r.user_id=(select auth.uid()) and r.status='registered')
 )
);

-- Both old and new clients link uploaded objects and require consent.
create or replace function eclean_private.complete_event_options(p_event uuid,p_summary text,p_before text,p_after text,p_consent boolean,p_issue_certificates boolean) returns void
language plpgsql security definer set search_path='' as $$
declare v_event public.events%rowtype; v_before text; v_after text;
begin
 if p_issue_certificates is null then raise exception 'Choose whether to issue certificates'; end if;
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501'; end if;
 select * into v_event from public.events where id=p_event for update;
 if not found or not public.can_manage_org(v_event.organization_id) then raise exception 'Not authorized' using errcode='42501'; end if;
 if v_event.lifecycle_status<>'scheduled' or v_event.review_status<>'approved' or v_event.ends_at>now() then raise exception 'Event is not ready for completion'; end if;
 if exists(select 1 from public.event_registrations r where r.event_id=p_event and r.status='registered' and not exists(select 1 from public.attendance a where a.registration_id=r.id))
 then raise exception 'Record attendance for all registered volunteers first'; end if;
 select name into v_before from storage.objects where bucket_id='eclean-event-evidence' and name=p_event::text||'/before';
 select name into v_after from storage.objects where bucket_id='eclean-event-evidence' and name=p_event::text||'/after';
 if (v_before is not null or v_after is not null) and p_consent is distinct from true then
  raise exception 'Confirm photo sharing consent before completion'; end if;
 if (v_before is not null and nullif(trim(p_before),'') is not null) or (v_after is not null and nullif(trim(p_after),'') is not null) then
  raise exception 'Remove the draft photo before using an external link'; end if;
 insert into public.event_outcomes(event_id,summary,before_photo_url,after_photo_url,media_consent_confirmed,completed_by,before_photo_path,after_photo_path)
 values(p_event,trim(p_summary),nullif(trim(p_before),''),nullif(trim(p_after),''),coalesce(p_consent,false),auth.uid(),v_before,v_after);
 if p_issue_certificates then
 insert into public.certificates(registration_id)
 select r.id from public.event_registrations r join public.attendance a on a.registration_id=r.id where r.event_id=p_event and r.status='registered' and a.status='present';
 end if;
 update public.events set lifecycle_status='completed' where id=p_event;
end $$;
create function public.finalize_event_with_media(p_event uuid,p_summary text,p_consent boolean,p_issue_certificates boolean) returns void
language sql security invoker set search_path='' as $$
 select eclean_private.complete_event_options(p_event,p_summary,null,null,p_consent,p_issue_certificates)
$$;
revoke all on function public.finalize_event_with_media(uuid,text,boolean,boolean) from public,anon,authenticated;
grant execute on function public.finalize_event_with_media(uuid,text,boolean,boolean) to authenticated;
