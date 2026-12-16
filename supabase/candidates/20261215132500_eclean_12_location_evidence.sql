-- Independent, opt-in Storage changes. Apply only with the reviewed client after 11.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('eclean-location-evidence','eclean-location-evidence',false,5242880,
        array['image/jpeg','image/png','image/webp']);

-- One optional private object per existing suggestion. Only its author can
-- attach while pending. The author can withdraw consent after review as well.
create function eclean_private.location_photo_access(p_name text, p_action text) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  suggestion public.location_suggestions%rowtype;
  target uuid;
begin
  if uid is null or p_name is null or
     p_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/site$'
    then return false; end if;
  target := split_part(p_name,'/',1)::uuid;
  if p_action = 'attach' then
    perform 1 from public.location_suggestions
      where id = target and submitted_by = uid and review_status = 'pending' for update;
    return found;
  end if;
  select * into suggestion from public.location_suggestions where id = target;
  if not found then return false; end if;
  if p_action = 'remove' then return suggestion.submitted_by = uid; end if;
  return p_action = 'view' and (suggestion.submitted_by = uid or
    (suggestion.review_status = 'pending' and public.is_eclean_admin()));
end $$;
revoke all on function eclean_private.location_photo_access(text,text) from public, anon, authenticated;
grant execute on function eclean_private.location_photo_access(text,text) to authenticated;

create policy location_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'eclean-location-evidence' and eclean_private.location_photo_access(name,'attach'));
create policy location_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'eclean-location-evidence' and eclean_private.location_photo_access(name,'view'));
create policy location_photo_remove on storage.objects for delete to authenticated
  using (bucket_id = 'eclean-location-evidence' and eclean_private.location_photo_access(name,'remove'));
-- No update or upsert policy. A terminal event must not strand private draft objects.
create function eclean_private.guard_draft_cancellation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from storage.objects where bucket_id = 'eclean-event-evidence'
             and name in (old.id::text || '/before', old.id::text || '/after')) then
    raise exception 'Remove event photo drafts before cancellation' using errcode='23514';
  end if;
  return new;
end $$;
revoke all on function eclean_private.guard_draft_cancellation() from public, anon, authenticated;
create trigger guard_draft_cancellation before update of lifecycle_status on public.events
  for each row when (new.lifecycle_status = 'canceled' and old.lifecycle_status = 'scheduled')
  execute function eclean_private.guard_draft_cancellation();
