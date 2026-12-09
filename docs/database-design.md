# Database design — proposed, not deployed

Supabase PostgreSQL and Auth are planned. This is a design document, not a migration. Implement and test migrations on a dedicated development project in milestone 2.

| Entity | Principal fields and constraints |
| --- | --- |
| profiles | id references auth.users, display_name, created_at; private by default |
| platform_admins | user_id references auth.users; grant and revoke only by trusted administrative operations |
| organizations | id, name, description, created_by, review_status (pending/approved/rejected), timestamps |
| organization_members | organization_id + user_id unique; role (owner/organizer/member); membership changes authorized by owner |
| events | id, organization_id, creator_id, category, title, description, public meeting location, starts_at, ends_at, capacity, supplies, participant instructions, permission confirmation, safety plan, waste handover plan, review_status, lifecycle_status |
| event_registrations | event_id + user_id unique; status (registered/withdrawn), timestamps |
| attendance | registration_id unique, attendance status, confirmed service minutes, recorded_by |
| announcements | event_id, author_id, message, created_at |
| event_outcomes | event_id unique, summary, completion date, organizer-reported results |
| event_media | event_id, storage path, caption, consent confirmation, visibility |
| certificates | unique attendance reference, certificate identifier, issued_at, revoked_at |
| location_suggestions | id, submitted_by, public location description, category, moderation status |
| review_history | reviewer, target type and id, decision, reason, timestamp; append only |

Use UUID identifiers and timestamptz, displayed in Asia/Manila. Validate end > start, capacity > 0, and service minutes >= 0. Public-facing event information must be separated from participant details and internal safety notes. Organizer accounts are individuals with organization-scoped roles, not a global role.

## Security requirements for implementation

- Enable row-level security on all exposed tables and deny access by default. Explicitly grant only required table and function privileges.
- Public users may read approved organizations and approved published events only. Pending and rejected submissions are never public. Canceled public events must clearly show cancellation if retained.
- Individuals may read their own registration, attendance and certificate; may not alter attendance, approval or service hours.
- Organization owners and authorized organizers may manage their own events and members only. Owners cannot promote themselves to platform admin.
- Administrator approval is performed through protected database operations; user-editable metadata must never grant privileged roles.
- Registration must be atomic, reject full/unapproved/canceled events, and allow a nonmember to join. Enforce capacity with transaction-safe locking; re-registration must not create duplicates.
- Event edits affecting approved details require review again; maintain the event's cancellation and rescheduling history for registered volunteers.
- Store private evidence in restricted Storage buckets; publish only consented media. Do not expose service-role keys or private participant records.
- Organizers handle actual permissions, safety, guardian consent, first aid, equipment, and disposal; the platform records requirements and updates, not official permit issuance.
- Test anonymous, volunteer, two unrelated organizations and administrator access; include cross-tenant denial tests, status-transition tests and concurrent registration tests before deployment.

No live Supabase credentials, SQL migration or project creation in this milestone.
