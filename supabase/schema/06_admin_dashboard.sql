-- Candidate migration: test before applying to the hosted eClean project.
create table public.review_history (
 id uuid primary key default gen_random_uuid(),
 target_type text not null check(target_type in ('organization','event','suggestion')),
 target_id uuid not null,
 target_label text not null,
 decision text not null check(decision in ('approved','rejected')),
 reviewer_id uuid not null references auth.users(id) on delete restrict,
 note text not null default '' check(char_length(note)<=1000),
 created_at timestamptz not null default now()
);
create index review_history_target_idx on public.review_history(target_type,target_id,created_at desc);
create index review_history_reviewer_idx on public.review_history(reviewer_id);
alter table public.review_history enable row level security;
revoke all on public.review_history from public,anon,authenticated;
grant select on public.review_history to authenticated;
create policy admin_review_history on public.review_history for select to authenticated using(public.is_eclean_admin());

-- Every successful review, including legacy direct updates, leaves an audit entry.
create function eclean_private.log_review() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_type text; v_label text; v_note text;
begin
 if new.review_status=old.review_status or new.review_status not in ('approved','rejected') then return new; end if;
 if auth.uid() is null or not public.is_eclean_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 case tg_table_name
 when 'organizations' then v_type:='organization';v_label:=new.name;
 when 'events' then v_type:='event';v_label:=new.title;
 when 'location_suggestions' then v_type:='suggestion';v_label:=new.location;
 else raise exception 'Unsupported review target';
 end case;
 v_note:=coalesce(current_setting('eclean.review_note',true),'');
 insert into public.review_history(target_type,target_id,target_label,decision,reviewer_id,note)
 values(v_type,new.id,v_label,new.review_status,auth.uid(),left(v_note,1000));
 return new;
end $$;
revoke all on function eclean_private.log_review() from public,anon,authenticated;
create trigger audit_org_review after update of review_status on public.organizations for each row execute function eclean_private.log_review();
create trigger audit_event_review after update of review_status on public.events for each row execute function eclean_private.log_review();
create trigger audit_suggestion_review after update of review_status on public.location_suggestions for each row execute function eclean_private.log_review();

create function public.review_submission(p_type text,p_id uuid,p_decision text,p_note text) returns void
language plpgsql security invoker set search_path='' as $$
declare v_count integer;
begin
 if not public.is_eclean_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
 if p_decision is null or p_decision not in ('approved','rejected') then raise exception 'Invalid review decision'; end if;
 if char_length(coalesce(p_note,''))>1000 then raise exception 'Review note too long'; end if;
 if p_decision='rejected' and char_length(trim(coalesce(p_note,'')))<3 then raise exception 'Enter a rejection reason'; end if;
 perform set_config('eclean.review_note',trim(coalesce(p_note,'')),true);
 case p_type
 when 'organization' then update public.organizations set review_status=p_decision where id=p_id and review_status='pending';
 when 'event' then update public.events set review_status=p_decision where id=p_id and review_status='pending' and lifecycle_status='scheduled';
 when 'suggestion' then update public.location_suggestions set review_status=p_decision where id=p_id and review_status='pending';
 else raise exception 'Invalid review target';
 end case;
 get diagnostics v_count=row_count;
 perform set_config('eclean.review_note','',true);
 if v_count<>1 then raise exception 'Submission unavailable or already reviewed'; end if;
end $$;
revoke all on function public.review_submission(text,uuid,text,text) from public,anon,authenticated;
grant execute on function public.review_submission(text,uuid,text,text) to authenticated;

-- Aggregate only. Admin sees platform-wide counts, organizers see their organization,
-- and any signed-in individual sees only their own volunteer activity.
create function eclean_private.dashboard_metrics(p_scope text,p_org uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare v_uid uuid:=auth.uid();
begin
 if v_uid is null then raise exception 'Sign in first' using errcode='42501'; end if;
 if p_scope='admin' then
  if not public.is_eclean_admin() then raise exception 'Administrator required' using errcode='42501'; end if;
  return jsonb_build_object(
   'organizations',(select count(*) from public.organizations where review_status='approved'),
   'pending_organizations',(select count(*) from public.organizations where review_status='pending'),
   'pending_events',(select count(*) from public.events where review_status='pending' and lifecycle_status='scheduled'),
   'pending_suggestions',(select count(*) from public.location_suggestions where review_status='pending'),
   'completed_events',(select count(*) from public.events where lifecycle_status='completed'),
   'registered_participations',(select count(*) from public.event_registrations where status='registered'),
   'confirmed_minutes',(select coalesce(sum(a.service_minutes),0) from public.attendance a join public.event_registrations r on r.id=a.registration_id join public.events e on e.id=r.event_id where e.lifecycle_status='completed' and a.status='present')
  );
 elsif p_scope='organization' then
  if p_org is null or not public.can_manage_org(p_org) then raise exception 'Not authorized' using errcode='42501'; end if;
  return jsonb_build_object(
   'pending_events',(select count(*) from public.events where organization_id=p_org and review_status='pending' and lifecycle_status='scheduled'),
   'upcoming_events',(select count(*) from public.events where organization_id=p_org and review_status='approved' and lifecycle_status='scheduled' and starts_at>now()),
   'completed_events',(select count(*) from public.events where organization_id=p_org and lifecycle_status='completed'),
   'registered_participations',(select count(*) from public.event_registrations where organization_id=p_org and status='registered'),
   'confirmed_minutes',(select coalesce(sum(a.service_minutes),0) from public.attendance a join public.event_registrations r on r.id=a.registration_id join public.events e on e.id=r.event_id where r.organization_id=p_org and e.lifecycle_status='completed' and a.status='present')
  );
 elsif p_scope='volunteer' then
  return jsonb_build_object(
   'upcoming_events',(select count(*) from public.event_registrations r join public.events e on e.id=r.event_id where r.user_id=v_uid and r.status='registered' and e.review_status='approved' and e.lifecycle_status='scheduled' and e.starts_at>now()),
   'completed_events',(select count(*) from public.event_registrations r join public.events e on e.id=r.event_id join public.attendance a on a.registration_id=r.id where r.user_id=v_uid and e.lifecycle_status='completed' and a.status='present'),
   'confirmed_minutes',(select coalesce(sum(a.service_minutes),0) from public.attendance a join public.event_registrations r on r.id=a.registration_id join public.events e on e.id=r.event_id where r.user_id=v_uid and e.lifecycle_status='completed' and a.status='present'),
   'certificates',(select count(*) from public.certificates c join public.event_registrations r on r.id=c.registration_id where r.user_id=v_uid)
  );
 end if;
 raise exception 'Invalid dashboard scope';
end $$;
revoke all on function eclean_private.dashboard_metrics(text,uuid) from public,anon,authenticated;
grant execute on function eclean_private.dashboard_metrics(text,uuid) to authenticated;
create function public.dashboard_metrics(p_scope text,p_org uuid default null) returns jsonb
language sql stable security invoker set search_path='' as $$ select eclean_private.dashboard_metrics(p_scope,p_org) $$;
revoke all on function public.dashboard_metrics(text,uuid) from public,anon,authenticated;
grant execute on function public.dashboard_metrics(text,uuid) to authenticated;
