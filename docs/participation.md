# Volunteer participation (Milestone 4)

Apply the reviewed 03_participation.sql schema draft after 01 and 02 on a dedicated development database. No hosted changes have been made. The eclean_private schema must not be exposed through the Data API.

- An authenticated individual saves a display name, then registers for any approved future scheduled event without joining its organization.
- Registration is idempotent. The database serializes joins and withdrawals on the event row, checks capacity and refuses unapproved/canceled/started events. Direct table writes are denied.
- Withdraw before the event starts (or after cancellation); a withdrawn row can be reused if registration reopens.
- Host organizers see participant display-name snapshots and status, not email, medical data, or consent forms.
- Participants can see in-app announcements and event schedule/cancellation history; refresh to fetch new updates. No email or push notifications.
- Location suggestions are moderated, not official pollution reports. Approved suggestions are available to signed-in users; submission identity is not exposed by the client API.
- A volunteer's event history stays visible during rescheduling review. Do not attend an unapproved schedule.
- Test actual Supabase Auth/PostgREST, simultaneous last-slot registration with two accounts, browser navigation, and notification visibility before release. Isolated PostgreSQL checks are not a substitute for live integration testing.
- Attendance, service hours, completion, evidence and certificates are planned for Milestone 5.
