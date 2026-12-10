# Volunteer participation

This feature supports individual volunteers joining approved environmental events. Volunteers do not need to join the host organization.

- An authenticated individual saves a display name, then registers for any approved future scheduled event.
- Registration is confirmed automatically. The database serializes joins and withdrawals on the event row, checks capacity and refuses unapproved, canceled, full or already-started events. Direct table writes are denied.
- Registration is idempotent. A withdrawn registration can be reused if registration is still open.
- Event hosts may be individuals or approved organizations. The individual event creator or an authorized organization owner/organizer can view participant display-name snapshots and registration status.
- Hosts can publish in-app announcements. Registered participants can read announcements and event schedule/cancellation history.
- Volunteers can see their own registrations and withdraw before the event starts (or after cancellation).
- Location suggestions are moderated and are not official pollution reports. Approved suggestions are available to signed-in users.
- A volunteer's event history stays visible during rescheduling review. Do not attend an unapproved schedule.
- Test actual Supabase Auth/PostgREST, simultaneous last-slot registration with two accounts, browser navigation and announcement visibility before release. Isolated PostgreSQL checks are not a substitute for live integration testing.
- Attendance, service hours, completion, evidence and certificates are supporting prototype features.
