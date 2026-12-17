\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.organizations(id,created_by,name,description,review_status)
values ('10000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000001',
  'Test organization','Local rehearsal only','approved');
insert into public.organization_members(organization_id,user_id,role)
values ('10000000-0000-4000-8000-000000000013','00000000-0000-4000-8000-000000000003','organizer');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$
declare
  payload jsonb := jsonb_build_object('title','Document test','category','Cleanup drive',
    'description','Private document rehearsal','location','Meeting point',
    'starts_at',now()+interval '10 days','ends_at',now()+interval '10 days 2 hours',
    'capacity',8,'supplies','Gloves','participant_instructions','Meet the supervisor',
    'permission_confirmed',true,'safety_plan','Supervised routes','waste_handover_plan','Collection point',
    'creator_id','00000000-0000-4000-8000-000000000002','review_status','approved');
  docs jsonb := '[{"kind":"proposal","media_type":"application/pdf","data":"JVBERi0xLjc="},
                  {"kind":"permission","media_type":"image/png","data":"iVBORw0KGgo="}]';
  k uuid;
begin
  if has_any_column_privilege(current_user,'public.events','insert') then
    raise exception 'Direct client insert bypasses document requirement'; end if;
  begin
    perform public.submit_event_with_documents(payload,'[]');
    raise exception 'Accepted empty packet';
  exception when check_violation then null; end;
  begin
    perform public.submit_event_with_documents(payload,jsonb_set(docs,'{1,data}','"QUJD"'));
    raise exception 'Accepted mismatched signature';
  exception when check_violation then null; end;
  begin
    perform public.submit_event_with_documents(payload,jsonb_set(docs,'{1,data}',to_jsonb(repeat('A',2796205))));
    raise exception 'Accepted oversized file';
  exception when check_violation then null; end;
  begin
    perform public.submit_event_with_documents(payload,jsonb_set(docs,'{1,kind}','"proposal"'));
    raise exception 'Accepted duplicate slot';
  exception when unique_violation then null; end;
  if exists(select 1 from public.events where title='Document test')
     or exists(select 1 from public.event_documents) then raise exception 'Partial submission'; end if;

  k := public.submit_event_with_documents(payload,docs);
  perform set_config('test.event_key',k::text,true);
  if not exists(select 1 from public.events where id=k and review_status='pending' and creator_id=auth.uid())
    or (select count(*) from public.event_documents where event_id=k) <> 2
    or public.download_event_document(k,'proposal') is distinct from 'JVBERi0xLjc='
    then raise exception 'Incorrect owner, status or bytes'; end if;
  begin
    delete from public.event_documents where event_id=k;
    raise exception 'Removed documents during review';
  exception when insufficient_privilege then null; end;
  begin
    perform public.confirm_event(k,now()+interval '10 days',now()+interval '10 days 2 hours','');
    raise exception 'Non-admin approved an event';
  exception when insufficient_privilege then null; end;

  payload := payload || '{"organization_id":"10000000-0000-4000-8000-000000000013"}';
  k := public.submit_event_with_documents(payload,docs);
  if (select count(*) from public.event_documents where event_id=k) <> 2 then
    raise exception 'Organization host cannot see documents'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
  begin
    perform public.submit_event_with_documents(payload,docs);
    raise exception 'User submitted on behalf of an unrelated organization';
  exception when insufficient_privilege then null; end;
  if exists(select 1 from public.event_documents) or public.download_event_document(k,'proposal') is not null
    then raise exception 'Pending files leaked'; end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
  k := public.submit_event_with_documents(payload,docs);
  delete from public.organization_members where organization_id=(payload->>'organization_id')::uuid and user_id=auth.uid();
  if public.download_event_document(k,'proposal') is not null then raise exception 'Former manager retained access'; end if;
  update public.events set review_status='approved' where id=k;
  if found then raise exception 'Former manager approved their own event'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$
declare k uuid := current_setting('test.event_key')::uuid;
begin
  if public.download_event_document(k,'permission') is distinct from 'iVBORw0KGgo='
    then raise exception 'Reviewer cannot access pending file'; end if;
  begin
    perform public.confirm_event(k,now()+interval '9 days',now()+interval '10 days 2 hours','');
    raise exception 'Stale approval succeeded';
  exception when no_data_found then null; end;
  perform public.confirm_event(k,now()+interval '10 days',now()+interval '10 days 2 hours','Checked');
  begin
    perform public.confirm_event(k,now()+interval '10 days',now()+interval '10 days 2 hours','');
    raise exception 'Repeated approval succeeded';
  exception when no_data_found then null; end;
  if (select count(*) from public.review_history where target_id=k and decision='approved' and note='Checked')<>1
    then raise exception 'Audit history mismatch'; end if;
  if public.download_event_document(k,'proposal') is not null then raise exception 'Reviewer retained private file'; end if;
end $$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
declare k uuid := current_setting('test.event_key')::uuid;
begin
  if not exists(select 1 from public.events where id=k) or exists(select 1 from public.event_documents)
    or public.download_event_document(k,'proposal') is not null
    then raise exception 'Incorrect public visibility after confirmation'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
  if has_table_privilege(current_user,'public.event_documents','select')
     or has_function_privilege(current_user,'public.download_event_document(uuid,text)','execute')
     or has_function_privilege(current_user,'public.submit_event_with_documents(jsonb,jsonb)','execute')
     or has_function_privilege(current_user,'public.confirm_event(uuid,timestamptz,timestamptz,text)','execute')
    then raise exception 'Anonymous attachment or admin privileges'; end if;
end $$;
rollback;
