# Completion and documentation (Milestone 5)

Apply the reviewed 04_completion.sql development schema after 01–03 on an isolated eClean database. No hosted database changes are included.

- After an approved event ends, authorized organizers record each registered person's present/absent status and confirmed service minutes. Minutes cannot exceed the scheduled duration or seven days. Withdrawn registrations are not eligible.
- Finalization requires attendance for all active registrations and a written outcome report. It locks the event and attendance records and issues one certificate record per confirmed attendee, not per registrant.
- Participants can read their own attendance, confirmed service time and certificate. Organizers can export their event's attendance as CSV; formula-like text is escaped.
- Before/after documentation initially uses optional HTTPS photo links, not direct upload. Organizers must confirm permission to share. Links are visible to the host and registered participants, not anonymous visitors. Externally hosted files have their own access controls; do not enter sensitive information or private signed URLs. Direct private Storage uploads remain a later integration task.
- Certificates are printable participation records with a unique database identifier, not official accredited credentials or publicly verified credentials. Printing and browser PDF output require real browser testing.
- The PostgreSQL harness exercises permission boundaries, premature attendance, excessive service time, missing consent, completion, certificate eligibility and record freezing. Live Supabase Auth/PostgREST, actual concurrent requests and browser print verification remain required.
