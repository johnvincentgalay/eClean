-- Apply with a document-enabled client. Works on 09 or after 10–12.
-- Keep small, immutable attachments separate from public event fields. One
-- transaction stores the event and its files, without staged objects or URLs.
create table public.event_documents (
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('proposal','permission','supporting')),
  media_type text not null check (media_type in ('application/pdf','image/jpeg','image/png')),
  content bytea not null check (octet_length(content) between 1 and 2097152),
  byte_count integer generated always as (octet_length(content)) stored,
  primary key (event_id, kind),
  constraint document_signature check (
    case media_type
      when 'application/pdf' then substring(content from 1 for 5) = decode('255044462d','hex')
      when 'image/jpeg' then substring(content from 1 for 3) = decode('ffd8ff','hex')
      when 'image/png' then substring(content from 1 for 8) = decode('89504e470d0a1a0a','hex')
      else false
    end
  )
);
alter table public.event_documents enable row level security;
revoke all on public.event_documents from public, anon, authenticated;
grant select on public.event_documents to authenticated;
create policy read_event_documents on public.event_documents for select to authenticated using (
  eclean_private.can_manage_event(event_id) or (
    public.is_eclean_admin() and exists (
      select 1 from public.events e where e.id = event_id
        and e.review_status = 'pending' and e.lifecycle_status = 'scheduled'
        and e.creator_id <> auth.uid()
    )
  )
);

-- Require the atomic path for new submissions. Older events can still be
-- reviewed, rescheduled and completed. Existing update policies remain in force.
revoke insert (organization_id,category,title,description,location,starts_at,ends_at,
  capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
  on public.events from authenticated;

-- The existing trigger excludes current managers from review. On 09 also
-- prevent a former manager from using a legacy update to review their own work.
create policy independent_event_reviewer on public.events as restrictive for update
  to authenticated using (creator_id <> (select auth.uid()) or eclean_private.can_manage_event(id));

create function eclean_private.submit_event_with_documents(p_event jsonb, p_documents jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  organizer uuid := auth.uid();
  org uuid := (p_event->>'organization_id')::uuid;
  start_time timestamptz := (p_event->>'starts_at')::timestamptz;
  end_time timestamptz := (p_event->>'ends_at')::timestamptz;
  event_key uuid;
  doc jsonb;
begin
  -- Match the submit_event policy. Never accept a client-supplied owner,
  -- review, lifecycle, creation time or event ID.
  if organizer is null or (org is not null and not public.can_manage_org(org)) then
    raise exception 'Host access required' using errcode='42501';
  end if;
  if start_time <= now() or not isfinite(start_time) or not isfinite(end_time) then
    raise exception 'Choose a future schedule' using errcode='23514';
  end if;
  if jsonb_typeof(p_documents) is distinct from 'array'
    or jsonb_array_length(p_documents) not between 1 and 3 then
    raise exception 'Attach one to three documents' using errcode='23514';
  end if;

  insert into public.events (creator_id,organization_id,category,title,description,location,
    starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan)
  values (organizer,org,p_event->>'category',p_event->>'title',p_event->>'description',p_event->>'location',
    start_time,end_time,(p_event->>'capacity')::integer,p_event->>'supplies',p_event->>'participant_instructions',
    (p_event->>'permission_confirmed')::boolean,p_event->>'safety_plan',p_event->>'waste_handover_plan')
  returning id into event_key;

  for doc in select value from jsonb_array_elements(p_documents) loop
    if octet_length(doc->>'data') > 2796204 then
      raise exception 'File exceeds 2 MiB' using errcode='23514';
    end if;
    insert into public.event_documents(event_id,kind,media_type,content)
    values (event_key,doc->>'kind',doc->>'media_type',decode(doc->>'data','base64'));
  end loop;
  return event_key;
end $$;

create function public.submit_event_with_documents(p_event jsonb, p_documents jsonb)
returns uuid language sql security invoker set search_path = '' as $$
  select eclean_private.submit_event_with_documents(p_event,p_documents)
$$;

-- Download a single file on demand under the same RLS as its metadata.
create function public.download_event_document(p_event uuid, p_kind text)
returns text language sql stable security invoker set search_path = '' as $$
  select encode(content,'base64') from public.event_documents
    where event_id=p_event and kind=p_kind
$$;

-- Lock the exact schedule the reviewer saw before publishing. Preserve the
-- existing review guard, audit log and notification triggers.
create function public.confirm_event(p_event uuid, p_start timestamptz, p_end timestamptz, p_note text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if not public.is_eclean_admin() then
    raise exception 'Administrator required' using errcode='42501';
  end if;
  perform 1 from public.events where id=p_event and review_status='pending'
    and lifecycle_status='scheduled' and starts_at=p_start and ends_at=p_end
    and creator_id<>auth.uid() and not eclean_private.can_manage_event(id) for update;
  if not found then raise exception 'Refresh the review queue' using errcode='P0002'; end if;
  perform public.review_submission('event',p_event,'approved',p_note);
end $$;

revoke all on function eclean_private.submit_event_with_documents(jsonb,jsonb),
  public.submit_event_with_documents(jsonb,jsonb), public.download_event_document(uuid,text),
  public.confirm_event(uuid,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function eclean_private.submit_event_with_documents(jsonb,jsonb),
  public.submit_event_with_documents(jsonb,jsonb), public.download_event_document(uuid,text),
  public.confirm_event(uuid,timestamptz,timestamptz,text) to authenticated;
