# Database design

Supabase Auth supplies the current user. PostgreSQL checks access with explicit grants, row-level security (RLS), constraints, triggers and restricted functions. The [nine recorded migrations](hosted-baseline.md) define the hosted schema. Treat `supabase/schema` as historical design drafts. The [candidate](../supabase/candidates) is separate.

## Records and ownership

| Tables | Rules |
|---|---|
| `profiles`, `platform_admins` | Users manage their own display name and can check their own administrator row. Only a trusted operator can grant that row. |
| `organizations`, `organization_members` | `created_by` identifies the owner. Each additional user has one member or organizer role per organization. Owners manage membership after approval. Members can leave. |
| `events` | `creator_id` defaults to the signed-in account. A null `organization_id` means individual hosting. Otherwise current managers of the approved organization control the event. Capacity is 1–10,000. The end must follow the start. |
| `event_registrations` | One row per event and user. Saves the display name at registration and tracks registered or withdrawn status. Hosts see their own event rosters. |
| `announcements`, `event_updates` | The database derives the organization on announcement insert and records event transitions. Hosts and current registrants can read changes. |
| `attendance`, `certificates` | At most one attendance record and one certificate per registration. The holder and authorized hosts can read them. |
| `event_outcomes` | One final report per event, including optional external links or private paths and a consent flag. |
| `location_suggestions`, `review_history` | Signed-in users can read approved suggestions. Authors can also read their own submissions. The API withholds the author's ID. Decision history is append-only for clients and visible to administrators. |

Migration 09 adds single-column event foreign keys alongside composite event/organization keys. PostgREST embeds in both directions must identify `event_registrations_event_id_fkey` explicitly. The host form inserts and then reloads, because the existing organization read policy can reject an immediate `INSERT ... RETURNING`.

## Enforced transitions

- New events start pending and scheduled, with a future start. Review affects publication. Lifecycle tracks scheduled, canceled and completed states separately. The server compares `timestamptz` values against its own clock. The UI converts event inputs from Asia/Manila and displays local Philippine time.
- `review_submission` checks administrator status and validates rejection notes. The event trigger blocks current managers from reviewing their own events. Rescheduling requires a changed future schedule before the original start and puts the event back into review. The client has no general edit grant for published content.
- `set_event_registration` locks the event row, verifies availability, identity and profile, and counts active registrations inside the same transaction. Repeated joins are idempotent. A rejoin updates the withdrawn row. Neither an administrator grant nor organization membership is needed.
- `record_event_attendance` and `finalize_event_with_options` enforce manager access, event timing, active registrations and finalization rules. [Completion](completion.md) explains record and Storage access.
- Only approved events appear publicly. Current and former registrants can still see their own event history during a schedule review. The public directory explicitly filters for approval even when the viewer has broader access.

## Proposed changes after 10

Candidate 11 adds a separate RLS-protected correction record. Only the explicit correction action copies a new reason. Only a rejected group’s owner or a rejected event’s current manager can read it. Existing and internal history stays private. The next decision clears stale feedback. It also prevents an administrator from reviewing their own group or site and provides an own-suggestion lookup without exposing anyone else’s ID.

Candidate 12 enables owner-bound site evidence and prevents cancellation from stranding event drafts. See [media rules](private-media.md) and [release gates](milestone-16.md). None of these proposals is in the recorded migration directory.

## Candidate 10 and remaining limits

The [proposed SQL](../supabase/candidates/20261213181500_eclean_10_review_availability.sql) fixes visibility during authorized organization inserts, enforces rejection reasons on legacy update paths, prevents former organizers from reviewing events they created and rejects non-finite schedules and wholly blank new event fields. It adds `event_availability` for at most 1,000 requested IDs, returning only event IDs and remaining places for eligible events. The final registration transaction remains authoritative. The frontend works with migration 09 with the availability flag off.

Keep permission confirmation as a required database boolean. Participant arrangements, category-specific preparation and other confirmations remain in existing text columns. The form checks these details and reviewers inspect them. The database does not validate each declaration inside the text. Older records may be unstructured, so the reader preserves unfamiliar text. If future reporting requires structured fields, introduce them additively and preserve unknown historical values.
