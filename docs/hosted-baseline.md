# Hosted development baseline

## Project

- Supabase project: `eClean`
- Reference: `wxzftqbwjiwzeltgrkfk`
- Region: Singapore (`ap-southeast-1`)
- Status at verification: `ACTIVE_HEALTHY`
- PostgreSQL: 17.12

This is the dedicated eClean development project. No other Supabase project was modified.

## Hosted migration history

The hosted project reports nine applied migrations:

1. `20261210021103_eclean_01_auth_organizations`
2. `20261210021105_eclean_02_events`
3. `20261210021107_eclean_03_participation`
4. `20261210021109_eclean_04_completion`
5. `20261210021207_eclean_05_initial_security_indexes`
6. `20261210022040_eclean_06_admin_dashboard`
7. `20261210053756_eclean_07_optional_records`
8. `20261210070311_eclean_08_private_media`
9. `20261210074920_eclean_09_individual_event_hosts`

The migration list was read directly from Supabase on 2026-12-10. Migration 9 is already applied; never reapply it. PR #14 restores the exact migration 8 file to repository history and adds migration 9 plus the matching application changes and regression tests.

## Current application and account state

- The public application tables inspected have row-level security enabled.
- The database has no platform administrator row, no profile rows and no events at the time of verification. One organization record exists.
- A verified test administrator must be provisioned before the full create → approve → publish → register workflow can be demonstrated.
- Cloudflare has an `eclean` Worker with static assets and an enabled Workers subdomain: [eClean prototype](https://eclean.johnvincent-galay.workers.dev). The deployment record is successful; HTTP-level browser verification is still pending.

## Verification boundary

- PR #14's latest recorded GitHub Actions run completed successfully: frontend validation, database authorization and browser smoke jobs all passed.
- The isolated PostgreSQL suite covers authorization, event lifecycle, volunteer registration, completion, dashboards, optional records, private evidence metadata and individual event hosting.
- Isolated SQL tests do not prove live Auth/PostgREST behavior, simultaneous browser registrations or actual Storage uploads/downloads.
- The private event-evidence bucket is private. Its optional direct-upload UI and authenticated transfer workflow are not required for the core prototype demonstration and need separate verification before use.
- Do not enter real participant data during prototype testing.

For frontend development, copy `.env.example` to `.env.local` and use only the development project's API URL and publishable key. Never expose secret/service-role keys.
