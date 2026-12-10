# Hosted development baseline

The dedicated eClean Supabase project (reference wxzftqbwjiwzeltgrkfk, Singapore) was initialized on 2026-12-10 against main commit f804e9acb0309faa317137d211ac87462bc80cc6. It was empty before initialization. No other project was modified.

The timestamped migration files in supabase/migrations are copies of the exact hosted migration bodies; outer transaction wrappers from the four source drafts were removed because the hosted migration runner handles transactions. The fifth migration restricts execution of the automatic RLS helper, adds foreign-key indexes, and optimizes the event submission policy. The original schema drafts remain historical sources. For fresh environments use the timestamped migrations, not both sets. Do not reapply already recorded migrations. Keep automated database deployment disabled until the migration history is reconciled and verified.

Verified: 12 public application tables with RLS enabled, four rollback-only hosted SQL regression suites (authorization, events, participation, completion), zero persistent test accounts/registrations/events/certificates, and no security advisor findings after hardening. Browser/API authentication, live frontend connection, concurrent requests and production deployment are not yet verified. No administrator account has been provisioned.

For frontend development, copy .env.example to .env.local and use the dedicated project's API URL and publishable key. Never expose secret/service-role keys. The first platform administrator must be appointed only after a real account is created and its identity confirmed.
