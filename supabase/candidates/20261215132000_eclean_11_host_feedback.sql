-- Rehearse after 10. Never expose historical review notes, reviewer IDs or flags.
-- Only decisions made with the new, explicitly host-facing action are shared.
create table public.submission_feedback (
  target_type text not null check (target_type in ('event','organization')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 1000),
  primary key (target_type, target_id)
);
alter table public.submission_feedback enable row level security;
revoke all on public.submission_feedback from public, anon, authenticated;
grant select on public.submission_feedback to authenticated;
create policy read_current_feedback on public.submission_feedback for select to authenticated using (
  (target_type = 'organization' and exists (
    select 1 from public.organizations o
    where o.id = target_id and o.created_by = (select auth.uid()) and o.review_status = 'rejected'
  )) or (target_type = 'event' and eclean_private.can_manage_event(target_id) and exists (
    select 1 from public.events e where e.id = target_id and e.review_status = 'rejected'
  ))
);

create function eclean_private.sync_feedback() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.target_type in ('event','organization') then
    delete from public.submission_feedback
      where target_type = new.target_type and target_id = new.target_id;
    if new.decision = 'rejected' and current_setting('eclean.share_correction', true) = 'yes' then
      insert into public.submission_feedback(target_type, target_id, reason)
      values (new.target_type, new.target_id, new.note);
    end if;
  end if;
  return new;
end $$;
revoke all on function eclean_private.sync_feedback() from public, anon, authenticated;
create trigger sync_feedback after insert on public.review_history
  for each row execute function eclean_private.sync_feedback();

-- Keep the existing invoker RPC and its RLS, single-decision and audit checks.
create function public.request_correction(p_type text, p_id uuid, p_reason text) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_type is null or p_type not in ('organization','event') then
    raise exception 'Unsupported correction target';
  end if;
  perform set_config('eclean.share_correction','yes',true);
  perform public.review_submission(p_type, p_id, 'rejected', p_reason);
  perform set_config('eclean.share_correction','',true);
end $$;
revoke all on function public.request_correction(text,uuid,text) from public, anon, authenticated;
grant execute on function public.request_correction(text,uuid,text) to authenticated;

-- These checks also apply to direct status changes by an administrator.
create function eclean_private.separate_reviewer() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if tg_table_name = 'organizations' then
    if old.created_by is distinct from auth.uid() then return new; end if;
  elsif old.submitted_by is distinct from auth.uid() then return new;
  end if;
  raise exception 'Another administrator must review this submission' using errcode = '42501';
end $$;
revoke all on function eclean_private.separate_reviewer() from public, anon, authenticated;
create trigger separate_organization_reviewer before update of review_status on public.organizations
  for each row execute function eclean_private.separate_reviewer();
create trigger separate_location_reviewer before update of review_status on public.location_suggestions
  for each row execute function eclean_private.separate_reviewer();

-- Authors can recognize their own suggestions without exposing submitted_by.
create function eclean_private.my_suggestions(p_ids uuid[]) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from public.location_suggestions
    where submitted_by = (select auth.uid()) and id = any(p_ids) and cardinality(p_ids) <= 100
$$;
revoke all on function eclean_private.my_suggestions(uuid[]) from public, anon, authenticated;
grant execute on function eclean_private.my_suggestions(uuid[]) to authenticated;
create function public.my_suggestions(p_ids uuid[]) returns setof uuid
language sql stable security invoker set search_path = ''
begin atomic
  select * from eclean_private.my_suggestions(p_ids);
end;
revoke all on function public.my_suggestions(uuid[]) from public, anon, authenticated;
grant execute on function public.my_suggestions(uuid[]) to authenticated;
