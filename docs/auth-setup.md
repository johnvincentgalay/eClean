# Authentication and development setup

eClean uses a dedicated Supabase development project. Keep this project separate from other applications and use fictional accounts while testing the prototype.

## Hosted database status

- Project reference: `wxzftqbwjiwzeltgrkfk` (Singapore / `ap-southeast-1`).
- Status at verification: `ACTIVE_HEALTHY`, PostgreSQL 17.12.
- **Nine migrations are recorded as applied**, through `20261210074920_eclean_09_individual_event_hosts`.
- Migration 8 provides private event-evidence storage; migration 9 enables individual event hosts while preserving organization-hosted events.
- The hosted migration list was checked directly. Do not reapply any recorded migration.
- Use the timestamped files in `supabase/migrations` as the source of truth. Do not apply the older `supabase/schema` drafts on top of the hosted database.

The eClean Cloudflare Worker is present at `https://eclean.johnvincent-galay.workers.dev`. Cloudflare reports a successful Worker deployment; verify the site in a browser before presenting it as a tested live workflow.

## Local frontend setup

1. Copy `.env.example` to `.env.local`.
2. Add the development project's API URL and publishable key.
3. Never place a secret or service-role key in a Vite environment variable or commit it to GitHub.
4. Run `npm ci`, `npm test`, `npm run build` and `npm run dev`.
5. Verify sign-up, email confirmation, sign-in, sign-out and profile creation with fictional accounts.

## Roles and workflows

- **Individual:** creates an account and profile; may submit an event as an individual host and may register for events.
- **Organization owner:** registers any organization for administrator review. After approval, the owner can add consenting members and assign organizer roles.
- **Organization organizer:** can create and manage events for an approved organization.
- **Volunteer:** can register for any approved event without joining its organization. Registration is automatic while capacity remains.
- **Administrator:** reviews organizations and event submissions. There is deliberately no client-side admin promotion.

The event host is either the individual creator or the approved organization. Individual events use a NULL `organization_id` and the authenticated `creator_id`; organization events retain their organization association. All new event submissions remain pending until an administrator approves them.

## Administrator setup

QA Organizer 2 was assigned the platform administrator role on December 10, 2026, with the project owner's explicit approval. A trusted database operator must promote any additional test account only after its identity has been confirmed. Change any weak QA administrator password immediately. The operator should use the account's verified Auth user UUID and grant access through `public.platform_admins`; never implement administrator promotion in the client. The administrator account is required to approve organizations and events during the demonstration.

## Privacy and test data

Use separate fictional accounts for the individual host, organization owner/organizer, volunteer and administrator. Do not enter real participant contacts, medical details, private addresses or consent forms. Never use a service-role key in the browser. Before any real deployment, review recovery, privacy, access controls and data retention.

Private event-evidence storage and its database policies are installed. The current core prototype does not depend on the optional direct-upload photo workflow; authenticated upload, download and removal still need separate browser/API verification before relying on them.
