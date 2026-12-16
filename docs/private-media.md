# Private evidence

## Location evidence in Milestone 16

Candidate 12 adds a separate private bucket for a single **site** object under an existing suggestion ID. It does not change the public location description or external link. The author can attach a photo while review is pending. An administrator can inspect it during review. Publication does not publish the file. Only the author retains normal read and removal rights after review. No client has an update policy. Delete through the Storage API to withdraw permission. Do not alter object metadata directly.

After verifying 10–12 locally, enable both host feedback and location evidence only in an isolated test build. Submit a fictional location, open the pending list and attach a consented photo. Test a failed request, check whether a file was saved, retry if needed, then verify independent review, author removal and unrelated access denial. If a moderator acted first, the upload must fail and the original text submission remains intact. Keep the public HTTPS option separate. The client rejects common token-bearing links and strips image metadata when encoding uploads. A private bucket cannot verify what is depicted.

For the real transfer script below, add `ECLEAN_MEDIA_REVIEWER_TOKEN` for a separate local reviewer with no role in the fixture event. This enables the additional location checks. Run against fictional local services only. For real events a host must clear draft photos before canceling after Candidate 12. A failed draft listing blocks completion until the host refreshes it. Reconcile old orphan objects with the owner and an approved retention process. No automated purge is performed.

## Private event photos

The review branch adapts the fixed before and after slots from [draft PR #13](https://github.com/johnvincentgalay/eClean/pull/13). Migrations 08 and 09 already define the bucket, policies and completion logic. No additional migration is needed for photos.

## Use and rollout

- HTTPS links remain available. The external provider controls who can open them. Never enter private signed URLs, credentials or sensitive information.
- Private draft controls are off by default. Set `VITE_ENABLE_PRIVATE_EVIDENCE=true` in an isolated build to enable them. This flag changes the interface only. Storage policies enforce authorization independently. Keep hosted rollout gated until a separate authenticated transfer check succeeds there.
- After an approved event ends, a host opens **Manage events → Attendance and event completion**. Use one private file or one external link for each stage. Only share images with permission. Avoid identifiable people, precise private addresses and other personal details.
- The browser checks type, signature and size, decodes the image and exports a JPEG up to 2,048 pixels on its longest side. This removes the original filename and metadata. It cannot remove faces or text in the image. The private bucket restricts uploads to JPEG, PNG or WebP up to 5 MiB. The browser checks and consent prompt are additional safeguards. They cannot certify the contents of a file or verify actual permission.
- Authorized hosts can review and explicitly remove drafts. Replacing a draft requires removing it first. Complete attendance and submit the outcome with permission to share the selected media. The existing `finalize_event_with_options` RPC binds the private objects, rejects conflicting links or missing consent, and locks the event. A report with no photos needs no photo consent.
- Hosts and registered volunteers can open finalized photos with their own authenticated session. Viewing opens a temporary browser object URL. Closing the preview releases it. The app does not generate public or signed download links. HTTPS entries continue to open externally.
- If a transfer fails, refresh records and check the draft before retrying. If the draft list fails, refresh it before completion. The database independently requires consent for saved drafts. Before disabling the draft controls, finish or remove pending drafts with the authorized hosts.

## Local verification and reproduction

The normal SQL suite verifies policy behavior on simulated metadata. The ordinary isolated browser suite uses real local Auth and PostgREST with the draft controls off. **Neither suite exercises actual file transfers.**

Run the separate transfer check only on a disposable, loopback Supabase stack with real Storage, the application migrations through 09, and fictional accounts. The script will upload and remove tiny test files, record attendance and permanently complete one test event.

1. Arrange a fresh approved event named exactly `Demonstration storage test`. It must have ended, remain scheduled, have no drafts, and have exactly one registered volunteer. Use separate host, participant and unrelated accounts. Repeat with a second fixture to cover the other host type.
2. In the test process environment, set `ECLEAN_MEDIA_PORT` to the local API gateway port on 127.0.0.1, `ECLEAN_MEDIA_PUBLIC_KEY` to its local publishable key and `ECLEAN_MEDIA_EVENT` to the fixture ID. The gateway must route `/rest/v1` and `/storage/v1` to the isolated services.
3. Supply short-lived local user access tokens through `ECLEAN_MEDIA_HOST_TOKEN`, `ECLEAN_MEDIA_PARTICIPANT_TOKEN` and `ECLEAN_MEDIA_OTHER_TOKEN`. Keep all tokens out of source control, logs and browser build variables. Never use a privileged key.
4. Run `node scripts/check-evidence.mjs`. Verify the three success messages, then dispose of the isolated test stack.

In this review, the script passed for individual and organization hosts against local Supabase Storage API v1.109.2 (file backend), PostgREST 14.18 and PostgreSQL 17.12. The separate local fixture used signed synthetic sessions and a loopback gateway. Tests covered rejected MIME, oversized files and wrong slots, non-host writes, host-only draft reads and deletion, byte-identical downloads, required consent, mixed-link completion, participant access, unrelated and anonymous denial and the final lock.

A separate 375 px Chromium exercise mounted the actual completion and volunteer components against those local services. It confirmed signature rejection before upload, permission controls, PNG-to-JPEG conversion, preview and removal, attendance and certificate creation, a mixed private and external report, and participant viewing. This used synthetic sessions. Hosted Storage transfers and email-based authentication remain unverified.
