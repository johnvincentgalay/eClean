\set ON_ERROR_STOP on
begin;
insert into public.organizations(id,created_by,name,description,review_status) values
('11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000001','Test host','Fictional host organization','approved');
insert into public.events(id,creator_id,organization_id,category,title,description,location,starts_at,ends_at,capacity,supplies,participant_instructions,permission_confirmed,safety_plan,waste_handover_plan,review_status) values
('22222222-2222-4222-8222-222222222222','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Past cleanup','Fictional cleanup event','Meeting place',now()-interval '4 hours',now()-interval '2 hours',5,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','approved'),
('33333333-3333-4333-8333-333333333333','00000000-0000-4000-8000-000000000001','11111111-1111-4111-8111-111111111111','Cleanup drive','Future cleanup','Fictional cleanup event','Meeting place',now()+interval '2 hours',now()+interval '4 hours',5,'Gloves and sacks','Meet organizer',true,'Supervised safe site','Handover arranged','approved');
insert into public.event_registrations(id,event_id,organization_id,user_id,volunteer_name) values
('44444444-4444-4444-8444-444444444444','22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111','00000000-0000-4000-8000-000000000002','Test participant');
do $$ begin
 if not exists(select 1 from storage.buckets where id='eclean-event-evidence' and not public and file_size_limit=5242880 and allowed_mime_types=array['image/jpeg','image/png','image/webp']) then raise exception 'Bucket settings incorrect'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 begin
  insert into storage.objects(bucket_id,name) values('eclean-event-evidence','22222222-2222-4222-8222-222222222222/before');
  raise exception 'Volunteer can upload';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ begin
 begin
  insert into storage.objects(bucket_id,name) values('eclean-event-evidence','33333333-3333-4333-8333-333333333333/before');
  raise exception 'Early upload permitted';
 exception when insufficient_privilege then null; end;
 begin
  insert into storage.objects(bucket_id,name) values('eclean-event-evidence','22222222-2222-4222-8222-222222222222/extra');
  raise exception 'Extra slot permitted';
 exception when insufficient_privilege then null; end;
end $$;
insert into storage.objects(bucket_id,name) values('eclean-event-evidence','22222222-2222-4222-8222-222222222222/before'),('eclean-event-evidence','22222222-2222-4222-8222-222222222222/after');
do $$ begin
 if (select count(*) from storage.objects where bucket_id='eclean-event-evidence')<>2 then raise exception 'Host cannot see photos'; end if;
 update storage.objects set name='22222222-2222-4222-8222-222222222222/extra' where bucket_id='eclean-event-evidence';
 if found then raise exception 'Object update allowed'; end if;
end $$;
delete from storage.objects where name='22222222-2222-4222-8222-222222222222/after' and bucket_id='eclean-event-evidence';
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='eclean-event-evidence') then raise exception 'Draft photos exposed'; end if;
 begin
  perform public.finalize_event_with_media('22222222-2222-4222-8222-222222222222','Fictional cleanup report',true,false);
  raise exception 'Volunteer can finalize';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select public.record_event_attendance('44444444-4444-4444-8444-444444444444','present',null);
do $$ begin
 begin
  perform public.finalize_event_with_media('22222222-2222-4222-8222-222222222222','Fictional cleanup report',false,false);
  raise exception 'Consent bypassed';
 exception when others then if sqlerrm<>'Confirm photo sharing consent before completion' then raise; end if; end;
end $$;
do $$ begin
 begin
  perform public.finalize_event_with_options('22222222-2222-4222-8222-222222222222','Fictional cleanup report',null,null,false,false);
  raise exception 'Legacy RPC bypassed consent';
 exception when others then if sqlerrm<>'Confirm photo sharing consent before completion' then raise; end if; end;
end $$;
select public.finalize_event_with_media('22222222-2222-4222-8222-222222222222','Fictional cleanup report',true,false);
do $$ begin
 if not exists(select 1 from public.event_outcomes where before_photo_path='22222222-2222-4222-8222-222222222222/before' and after_photo_path is null and media_consent_confirmed) then raise exception 'Media not linked'; end if;
 delete from storage.objects where bucket_id='eclean-event-evidence';
 if found then raise exception 'Final evidence deleted'; end if;
 begin
  insert into storage.objects(bucket_id,name) values('eclean-event-evidence','22222222-2222-4222-8222-222222222222/after');
  raise exception 'Completed event upload permitted';
 exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$ begin
 if (select count(*) from storage.objects where bucket_id='eclean-event-evidence')<>1 then raise exception 'Registered participant cannot see consented photo'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='eclean-event-evidence') then raise exception 'Unrelated user can see evidence'; end if;
end $$;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$ begin
 if exists(select 1 from storage.objects where bucket_id='eclean-event-evidence') then raise exception 'Anonymous evidence access'; end if;
end $$;
rollback;
