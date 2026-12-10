# Administration and dashboards (Milestone 6)

The administrator workspace centralizes pending organizations, events and location suggestions. It displays the oldest 100 pending items per queue and paginates review history in groups of 25. Event review includes scheduling, site permission confirmation, participant instructions, safety and waste arrangements. Approval is not a government permit.

The review RPC validates the administrator role and requires a reason for rejection. Existing direct status updates remain compatible and are logged by database triggers (without a note if none is supplied). Review history is append-only through the client API and visible only to platform administrators. The history starts with this migration; it does not reconstruct previous decisions. Do not put private participant information in notes.

Dashboard totals are computed by a server-side function with explicit authorization: volunteer totals for the signed-in person, organization totals for its authorized managers, and platform-wide aggregate totals for administrators. Active registrations are participation records, not unique volunteers. Confirmed service time counts only completed events with present attendance. Summary CSV exports contain counts, not participant personal information.

The hosted migration was applied and verified on the dedicated eClean project on December 10, 2026. Its exact SQL is recorded in `supabase/migrations/20261210022040_eclean_06_admin_dashboard.sql`. Use only the versioned migrations for fresh databases; the schema candidate is retained as historical reference. Hosted dashboard regression tests passed with rollback-only fixtures; the security advisor reported no findings. No platform administrator is created automatically.

Test browser navigation, review queues, note rendering, report downloads and role switching with fictional accounts before production use. Authentication email delivery and live Data API integration are still pending.
