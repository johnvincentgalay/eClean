# Hosted development baseline

## Project

- Supabase project: `eClean`
- Reference: `wxzftqbwjiwzeltgrkfk`
- Region: Singapore (`ap-southeast-1`)
- Status at last inspection: `ACTIVE_HEALTHY`
- PostgreSQL: 17.12

This is the dedicated eClean development project. No other Supabase project was modified.

## Hosted migration history

The hosted project reports eight applied migrations:

1. `20261210021103_eclean_01_auth_organizations`
2. `20261210021105_eclean_02_events`
3. `20261210021107_eclean_03_participation`
4. `20261210021109_eclean_04_completion`
5. `20261210021207_eclean_05_initial_security_indexes`
6. `20261210022040_eclean_06_admin_dashboard`
7. `20261210053756_eclean_07_optional_records`
8. `20261210070311_eclean_08_private_media`

PR #14 restores the exact eighth migration file to the main repository history and adds a candidate ninth migration for individual event hosts. Migration 9 has not yet been applied to the hosted project. Apply it only after isolated CI passes and the change is reviewed. Never reapply an already recorded migration.

## Verification boundary

- The project metadata and migration history were read directly from Supabase.
- The existing database tables have row-level security enabled.
- The isolated PostgreSQL CI suite is designed to cover authorization, event lifecycle, volunteer registration, completion, dashboards, optional records and private evidence metadata.
- Isolated SQL tests do not prove live Auth/PostgREST behavior, simultaneous browser registrations, real Storage uploads/downloads or production deployment.
- The private event evidence bucket is private. Its authenticated browser/API workflow remains a separate verification item.
- The first platform administrator must be appointed only after a real test account is created and its identity is confirmed.

For frontend development, copy `.env.example` to `.env.local` and use only the development project's API URL and publishable key. Never expose secret/service-role keys.
