# eClean

Community Environmental Event Coordination System for Iligan City.

eClean connects organizations conducting cleanup drives, tree planting, recycling campaigns and other environmental activities with individual volunteers. Volunteers will not need to join an organization to register for its public events.

## Getting started

Install Node.js 22.12 or later (a supported LTS release is recommended).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the example filtering tests and `npm run build` for the production build.

## Current status

Milestones 2–3 add individual accounts, organization review, scoped member management, event submission, event review, public event browsing, rescheduling and cancellation. These require a dedicated development Supabase project and the reviewed schema drafts. Without configuration the site displays clearly marked fictional examples. Milestone 4 adds individual event registration, capacity enforcement, withdrawal, participant lists, in-app announcements, schedule history and moderated location suggestions. Milestone 5 adds organizer attendance and confirmed service minutes, event completion reports, optional consented before/after photo links, printable participation certificates and CSV export. Hosted deployment and direct image upload remain pending. Do not enter actual participant details.

- [Event completion](docs/completion.md)
- [Volunteer participation](docs/participation.md)
- [Authentication setup](docs/auth-setup.md)
- [Database design](docs/database-design.md)
- [Development roadmap](docs/roadmap.md)

The dependency lockfile is committed. Use npm ci for reproducible installations. Never commit actual credentials, real participant information or a Supabase service-role key.

Milestone 6 introduces a centralized administrator review workspace, review history, role-scoped dashboard totals and CSV summaries. The hosted dashboard migration is recorded in `supabase/migrations/20261210022040_eclean_06_admin_dashboard.sql`. See [hosted baseline](docs/hosted-baseline.md).

Milestone 7 refines the public event directory and introduces responsive role-aware workspace navigation. See [UI verification checklist](docs/ui-verification.md).

Milestone 8 adds release configuration validation, static hosting security headers, and Chromium smoke tests. The website is not yet deployed; see [release procedure and acceptance gates](docs/release.md).
