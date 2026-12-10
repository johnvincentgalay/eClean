# Administration and dashboards (Milestone 6)

The administrator workspace centralizes pending organizations, events and location suggestions. It displays the oldest 100 pending items per queue and paginates review history in groups of 25. Event review includes scheduling, site permission confirmation, participant instructions, safety and waste arrangements. Approval is not a government permit.

The review RPC validates the administrator role and requires a reason for rejection. Existing direct status updates remain compatible and are logged by database triggers (without a note if none is supplied). Review history is append-only through the client API and visible only to platform administrators. The history starts with this migration; it does not reconstruct previous decisions. Do not put private participant information in notes.

Dashboard totals are computed by a server-side function with explicit authorization: volunteer totals for the signed-in person, organization totals for its authorized managers, and platform-wide aggregate totals for administrators. Active registrations are participation records, not unique volunteers. Confirmed service time counts only completed events with present attendance. Summary CSV exports contain counts, not participant personal information.

The candidate SQL in supabase/schema/06_admin_dashboard.sql is tested after the five recorded migrations. Do not deploy it alongside a future timestamped copy: after CI passes, apply it once as a tracked hosted migration and record the actual assigned version in supabase/migrations, then change CI to use the versioned file only. No hosted change is made in this PR. No platform administrator is created automatically.

Test browser navigation, review queues, note rendering, report downloads and role switching with fictional accounts before production use. Authentication email delivery and live Data API integration are still pending.
