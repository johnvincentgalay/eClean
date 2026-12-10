# Authentication and development setup

eClean uses a dedicated Supabase development project. The hosted project is separate from other applications and must remain a development environment for the prototype.

## Hosted database status

- Project reference: `wxzftqbwjiwzeltgrkfk` (Singapore / `ap-southeast-1`).
- The hosted database reports PostgreSQL 17 and is active.
- Eight migrations are recorded through `eclean_08_private_media`.
- PR #14 adds the repository copy of migration 8 and a candidate migration 9 for individual event hosts. Do not apply migration 9 until its isolated CI checks pass and the migration is reviewed.
- Use the timestamped files in `supabase/migrations` as the source of truth. Do not apply the older `supabase/schema` drafts on top of the hosted database.

## Local frontend setup

1. Copy `.env.example` to `.env.local`.
2. Add the development project's API URL and publishable key.
3. Never place a secret or service-role key in a Vite environment variable or commit it to GitHub.
4. Run `npm ci`, `npm test`, `npm run build` and `npm run dev`.
5. Verify sign-up, email confirmation, sign-in, sign-out and profile creation with fictional accounts.

## Roles and workflows

- **Individual:** creates an account and profile; may submit an event as an individual host and may register for events.
- **Organization owner:** registers an organization for administrator review. After approval, the owner can add consenting members and assign organizer roles.
- **Organization organizer:** can create and manage events for an approved organization.
- **Volunteer:** can register for any approved event without joining its organization. Registration is automatic while capacity remains.
- **Administrator:** reviews organizations and events. There is deliberately no client-side admin promotion.

The event host is either the individual creator or the approved organization. Individual events use a NULL `organization_id` and the authenticated `creator_id`; organization events retain their organization association. Event submissions remain pending until an administrator approves them.

To designate a test administrator, a trusted database operator must insert the confirmed test account UUID into `public.platform_admins`. Do this only for a test account whose identity has been verified. Never promote an account from the client.

## Privacy and test data

Use separate fictional accounts for the individual host, organization owner/organizer, volunteer and administrator. Do not enter real participant contacts, medical details, private addresses or consent forms. Never use a service-role key in the browser. Before any real deployment, review recovery, privacy, access controls and data retention.

Private event evidence is stored in a private bucket. The isolated database suite checks its metadata policies; authenticated upload, download and removal still require browser/API verification before relying on the feature.
