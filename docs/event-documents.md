# Event submissions and confirmation

## Hosting

Choose **Create an event → Hosting documents**. Attach one to three files, one per field. Use an event proposal, site or barangay permission, or another supporting document such as a hosting letter. Include any permission the venue requires. eClean does not issue permits.

Each PDF, JPEG or PNG may be up to 2 MiB. Redact personal information and remove identifying metadata before selecting files. The original bytes are retained. The app discards original filenames. The tab draft saves event text only. Changing hosts clears selected files after confirmation. A revised copy needs fresh attachments. Rescheduling keeps the same files and returns the event for review.

**Manage events** shows the submitted documents to the individual host or current managers of the host organization. Visitors, volunteers and ordinary organization members have no file access.

## Administration

Choose **Review and confirm events** on the overview. Check the schedule, documents and safety arrangements. Use **Confirm and publish** to list the event, or **Reject** with a reason. A different administrator must handle events you submitted or manage. The reviewer loses document access after a decision or cancellation. A downloaded copy remains on the device. Keep it private.

Confirmation checks the schedule against the one displayed and uses the existing review log. If another administrator already acted or the schedule changed, refresh the queue. Earlier events submitted without documents remain reviewable.

## Development setup

Apply [candidate 13](../supabase/candidates/20261217163000_eclean_13_event_documents.sql) in a single transaction on a development database with migrations 01–09. It also works after 10–12. Set `VITE_ENABLE_EVENT_DOCUMENTS=true` and rebuild the frontend for that database. Roll out both changes together. The migration removes direct event inserts from the authenticated role. Old clients can still read events but cannot submit them after this change. Leave the flag off for databases without candidate 13.

The submitted event and file bytes commit together through `submit_event_with_documents`. The client requests metadata for the host and review panels and fetches individual files on demand. PostgreSQL enforces access, number, size, MIME type and file headers. Header checks cannot detect malware. The prototype keeps documents for the life of the event. Before accepting sensitive documents, establish retention and scanning procedures and review database space. The maximum packet is 6 MiB before base64 encoding.

## Local activities

With both Supabase variables empty, the read-only directory contains six activities scheduled on upcoming weekends in Philippine time. Connected builds use only approved database records. The app never adds fixtures after a failed or empty request.

For a disposable local PostgreSQL database, run `node scripts/seed-activities.mjs HOST_UUID` with the UUID of an existing local Auth user. Use a local database owner, `PGHOST=127.0.0.1` and the appropriate `PGPORT`, `PGUSER` and `PGDATABASE` settings for the local stack. This creates five organizer groups and six approved activities. Repeated runs preserve existing rows and registrations. No seed runs as part of a migration or build.

## Verification

Run `npm test` and `npm run build`. The [database checks](../tests/db/event-documents.sql) run after candidate 13 on the isolated test harness. With the [browser test dependencies](../browser/isolated.sh) installed, run the following.

```sh
ECLEAN_QA_DOCUMENTS=1 bash browser/isolated.sh -g 'Hosting documents'
ECLEAN_QA_CANDIDATES=1 bash browser/isolated.sh -g 'Hosting documents|M16 C|M16 F|M16 H'
```
