# eClean

Community Environmental Event Coordination System for Iligan City.

eClean is a simple community platform for creating and joining cleanup drives and other environmental activities. Both individuals and organizations can host events. Volunteers can register for public events without joining the host organization.

## Core prototype workflow

1. An individual creates an account, completes their profile and can submit an event as an individual host.
2. An organization can register, add members after approval and submit events under its organization.
3. Event hosts confirm required site permission, safe access, weather, supervision, protective equipment, hazardous-waste referral and waste handover arrangements. An administrator reviews organizations and event submissions before they become public.
4. Volunteers browse approved events and register directly. Registration is confirmed automatically while capacity is available.
5. Hosts view the participant list, publish announcements and manage event schedules.
6. Hosts can record attendance and complete an activity report.

## Getting started

Install Node.js 22.12 or later (a supported LTS release is recommended).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run `npm test` for the frontend tests and `npm run build` for the production build.

## Prototype status

The dedicated eClean Supabase development project is active with nine migrations recorded, including individual event hosting and private event evidence storage. PR #14 contains the matching application changes and passed isolated database authorization, frontend validation and browser smoke checks. The ninth migration has been applied to the development project.

The main demonstration should focus on the three essential journeys: an individual or organization creates an event, an administrator approves it, and a volunteer registers. Attendance, completion records and private evidence are supporting features, not blockers for demonstrating event creation and participation.

Without Supabase configuration the public site displays clearly marked fictional examples. Do not enter real participant details during development. The private evidence workflow still needs separate authenticated browser/API verification.

- [Research paper alignment](docs/paper-alignment.md)
- [Volunteer participation](docs/participation.md)
- [Event completion](docs/completion.md)
- [Authentication and development setup](docs/auth-setup.md)
- [Database design](docs/database-design.md)
- [Development roadmap](docs/roadmap.md)
- [Hosted development baseline](docs/hosted-baseline.md)

Use `npm ci` for reproducible installations. Never commit actual credentials, participant information or a Supabase service-role key.
