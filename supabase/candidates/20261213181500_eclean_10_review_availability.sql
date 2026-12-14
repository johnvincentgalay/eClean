-- Candidate after 09. Rehearse separately and promote only after recovery is verified.
-- During INSERT ... RETURNING a lookup by event ID cannot yet see the new row.
-- Use the proposed row's organization and the same approved-manager rule as
-- submit_event. Individual ownership and administrator access are unchanged.
alter policy staff_events on public.events using (
  (organization_id is null and creator_id = (select auth.uid()))
  or (organization_id is not null and public.can_manage_org(organization_id))
  or public.is_eclean_admin()
);

-- Keep the existing review RPC, audit triggers and recorded decisions. The trigger
-- also runs on legacy status updates, which did not require a reason for rejection.
create or replace function eclean_private.log_review() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_type text;
  v_label text;
  v_note text := coalesce(current_setting('eclean.review_note', true), '');
begin
  if new.review_status = old.review_status or new.review_status not in ('approved','rejected') then
    return new;
  end if;
  if auth.uid() is null or not public.is_eclean_admin() then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  case tg_table_name
    when 'organizations' then v_type := 'organization'; v_label := new.name;
    when 'events' then
      -- can_manage_event checks current privileges. The original submitter
      -- must also recuse themselves after leaving the organization.
      if old.creator_id = auth.uid() then
        raise exception 'Another administrator must review this event' using errcode='42501';
      end if;
      v_type := 'event'; v_label := new.title;
    when 'location_suggestions' then v_type := 'suggestion'; v_label := new.location;
    else raise exception 'Unsupported review target';
  end case;
  if new.review_status = 'rejected' and
     char_length(regexp_replace(v_note, '[[:space:]]', '', 'g')) < 3 then
    raise exception 'Enter a rejection reason';
  end if;
  insert into public.review_history(target_type,target_id,target_label,decision,reviewer_id,note)
  values(v_type,new.id,v_label,new.review_status,auth.uid(),v_note);
  return new;
end $$;
revoke all on function eclean_private.log_review() from public,anon,authenticated;

-- The earlier length checks trim spaces but accept an entire field of line breaks.
-- Validate new content and schedule changes without rewriting older rows or
-- preventing an organizer from canceling an existing event.
create function eclean_private.validate_event_submission() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if not isfinite(new.starts_at) or not isfinite(new.ends_at) then
    raise exception 'Enter a valid start and end time' using errcode='23514';
  end if;
  if tg_op = 'INSERT' and (
    new.title !~ '[^[:space:]]' or new.location !~ '[^[:space:]]' or
    new.description !~ '[^[:space:]]' or new.supplies !~ '[^[:space:]]' or
    new.participant_instructions !~ '[^[:space:]]' or new.safety_plan !~ '[^[:space:]]' or
    new.waste_handover_plan !~ '[^[:space:]]'
  ) then
    raise exception 'Complete the event, participant and safety information' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function eclean_private.validate_event_submission() from public,anon,authenticated;
create trigger validate_event_submission before insert or update of starts_at,ends_at
on public.events for each row execute function eclean_private.validate_event_submission();

-- Return only available places for public, registration-eligible events.
-- An approved organization must still exist for organization-hosted events.
-- Admission remains atomic and is decided by set_event_registration.
create function eclean_private.event_availability(p_events uuid[])
returns table(event_id uuid, spots_left integer)
language sql stable security definer set search_path='' as $$
  select e.id, greatest(0, e.capacity - (
    select count(*) from public.event_registrations r
    where r.event_id = e.id and r.status = 'registered'
  ))::integer
  from public.events e
  where cardinality(p_events) between 1 and 1000
    and e.id = any(p_events)
    and e.review_status = 'approved' and e.lifecycle_status = 'scheduled'
    and e.starts_at > now()
    and (e.organization_id is null or exists (
      select 1 from public.organizations o
      where o.id = e.organization_id and o.review_status = 'approved'
    ))
$$;
revoke all on function eclean_private.event_availability(uuid[]) from public,anon,authenticated;
grant execute on function eclean_private.event_availability(uuid[]) to anon,authenticated;

-- Resolve the private helper at definition time (PostgreSQL 14+). Anonymous
-- callers do not need USAGE on the private schema or SELECT on volunteer records.
create function public.event_availability(p_events uuid[])
returns table(event_id uuid, spots_left integer)
language sql stable security invoker set search_path=''
begin atomic
  select * from eclean_private.event_availability(p_events);
end;
revoke all on function public.event_availability(uuid[]) from public,anon,authenticated;
grant execute on function public.event_availability(uuid[]) to anon,authenticated;
