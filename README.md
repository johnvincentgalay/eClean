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

Milestone 2 adds email/password account screens, profiles, organization review and organization-scoped member management. These require a dedicated development Supabase project and the reviewed schema draft. Events remain fictional examples; live event registration and deployment are not implemented yet. Do not enter actual participant details.

- [Authentication setup](docs/auth-setup.md)
- [Database design](docs/database-design.md)
- [Development roadmap](docs/roadmap.md)

The dependency lockfile is committed. Use npm ci for reproducible installations. Never commit actual credentials, real participant information or a Supabase service-role key.
