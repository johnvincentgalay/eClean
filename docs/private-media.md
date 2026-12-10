# Milestone 9.2 — Private event documentation

One optional before and after image per event, in the private eclean-event-evidence bucket. JPEG, PNG and WebP; 5 MiB per object. Authorized hosts upload and remove draft files after an approved event ends. No overwriting or post-completion mutations through the client. Confirm sharing consent before uploading and before finalizing. Both legacy and new completion RPCs link actual stored object paths under a transaction; no client-supplied object path or public URL is accepted by the new endpoint. Existing external URL reports remain readable. Registered participants can read consented linked images after completion; unrelated and anonymous accounts cannot. The UI fetches authenticated blobs on demand and revokes local blob URLs when hidden or unmounted.

No automatic stripping of EXIF metadata, image-content moderation or storage retention scheduler; organizers must avoid sensitive information and remove identifying metadata before sharing. Canceled events with leftover draft uploads may require trusted operator cleanup through the Storage API/dashboard, never direct SQL deletion of object metadata.

Release sequence: verify candidate on isolated CI, apply to the dedicated hosted eClean database, mirror the exact migration, remove candidate, rerun CI and merge only if green. PostgreSQL harness simulates storage metadata and RLS; real authenticated API upload, list, download, removal, browser viewing, MIME/size enforcement and concurrent completion tests must be exercised separately. No real photos or user credentials in automated tests.

References: https://supabase.com/docs/guides/storage/buckets/creating-buckets and https://supabase.com/docs/guides/storage/security/access-control.
