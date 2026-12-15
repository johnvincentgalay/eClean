\set ON_ERROR_STOP on
begin;
insert into public.platform_admins values ('00000000-0000-4000-8000-000000000003');
insert into public.events(creator_id,category,title,description,location,starts_at,ends_at,capacity,supplies,
  participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status)
values ('00000000-0000-4000-8000-000000000001','Cleanup drive','Demo','Fictional cleanup','Park gate',
  now()-interval '2 hours',now()-interval '1 hour',2,'Gloves','Meet the host',true,'Emergency desk','Recovery center','approved')
returning id as event \gset
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
insert into storage.objects(bucket_id,name) values ('eclean-event-evidence',:'event'||'/before');
do $$ begin
  begin
    update public.events set lifecycle_status='canceled';
    raise exception 'Stranded a private draft';
  exception when check_violation then null; end;
end $$;
delete from storage.objects;
update public.events set lifecycle_status='canceled';
insert into public.location_suggestions(location,category,description) values ('Park gate','Cleanup drive','Fictional public location') returning id as site \gset
set local test.site=:'site';
insert into storage.objects(bucket_id,name) values ('eclean-location-evidence',:'site'||'/site');
do $$ begin
  if (select count(*) from public.my_suggestions(array[current_setting('test.site')::uuid]))<>1 then raise exception 'Owner missing'; end if;
  update storage.objects set name='other';
  if found then raise exception 'Updated a private photo'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$ begin
  if exists(select from storage.objects) or exists(select from public.my_suggestions(array[current_setting('test.site')::uuid]))
  then raise exception 'Unrelated account sees photo or author'; end if;
  begin
    insert into storage.objects(bucket_id,name) values ('eclean-location-evidence',gen_random_uuid()::text||'/site');
    raise exception 'Uploaded an orphan';
  exception when insufficient_privilege then null; end;
  delete from storage.objects;
  if found then raise exception 'Deleted another account photo'; end if;
end $$;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000003';
do $$ begin
  if (select count(*) from storage.objects)<>1 then raise exception 'Missing reviewer evidence'; end if;
  delete from storage.objects;
  if found then raise exception 'Reviewer deleted evidence'; end if;
end $$;
select public.review_submission('suggestion',:'site','approved','Reviewed');
do $$ begin
  if exists(select from storage.objects) then raise exception 'Review access persisted'; end if;
end $$;
set local role anon;
set local request.jwt.claim.sub='';
do $$ begin
  if exists(select from storage.objects) then raise exception 'Published private evidence'; end if;
end $$;
set local role authenticated;
set local request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$ begin
  delete from storage.objects;
  if not found then raise exception 'Cannot withdraw consent'; end if;
  begin
    insert into storage.objects(bucket_id,name) values ('eclean-location-evidence',current_setting('test.site')||'/site');
    raise exception 'Attached a photo after review';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
