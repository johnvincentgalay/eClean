-- Preserve Supabase's automatic RLS event trigger; deny direct client execution.
do $$ begin
 if to_regprocedure('public.rls_auto_enable()') is not null then
   execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
 end if;
end $$;
create index if not exists announcements_author_idx on public.announcements(author_id);
create index if not exists announcements_event_org_idx on public.announcements(event_id,organization_id);
create index if not exists attendance_recorder_idx on public.attendance(recorded_by);
create index if not exists outcomes_completer_idx on public.event_outcomes(completed_by);
create index if not exists registrations_event_org_idx on public.event_registrations(event_id,organization_id);
create index if not exists event_updates_event_org_idx on public.event_updates(event_id,organization_id);
create index if not exists events_creator_idx on public.events(creator_id);
create index if not exists suggestions_submitter_idx on public.location_suggestions(submitted_by);
alter policy submit_event on public.events with check (
 public.can_manage_org(organization_id) and creator_id=(select auth.uid())
 and review_status='pending' and lifecycle_status='scheduled' and starts_at > now()
);
