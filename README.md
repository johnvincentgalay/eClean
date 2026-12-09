# eClean

Community Environmental Event Coordination System for Iligan City.

eClean connects organizations conducting cleanup drives, tree planting, recycling campaigns and other environmental activities with individual volunteers. Volunteers will not need to join an organization to register for its public events.

## Getting started

Install Node.js 22.12 or later (a supported LTS release is recommended).

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the example filtering tests and `npm run build` for the production build.

## Current status

Milestones 2–3 add individual accounts, organization review, scoped member management, event submission, event review, public event browsing, rescheduling and cancellation. These require a dedicated development Supabase project and the reviewed schema drafts. Without configuration the site displays clearly marked fictional examples. Milestone 4 adds individual event registration, capacity enforcement, withdrawal, participant lists, in-app announcements, schedule history and moderated location suggestions. Attendance and deployment are not implemented yet. Do not enter actual participant details.

- [Volunteer participation](docs/participation.md)
- [Authentication setup](docs/auth-setup.md)
- [Database design](docs/database-design.md)
- [Development roadmap](docs/roadmap.md)

The initial development environment could not reach the npm registry. A dependency lockfile must be generated and committed after a successful installation; until then builds are not fully reproducible. Never commit actual credentials, real participant information or a Supabase service-role key.
