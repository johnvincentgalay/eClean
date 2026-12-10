# eClean development release

## Hosting

Use the existing eClean Cloudflare Worker connected to johnvincentgalay/eClean. Do not create a duplicate Pages project. This is a development preview; noindex discourages indexing but does not restrict access. Do not submit real participant data until acceptance checks pass.

Workers Builds settings (Settings > Build):
- Production branch: main
- Build command: node scripts/check-release-config.mjs && npm run build
- Deploy command: npx --yes wrangler@4.172.1 deploy --name eclean --assets ./dist --compatibility-date 2026-12-07
- Root directory: repository root
- Preview builds: disabled during initial testing
- NODE_VERSION: 22 (or a supported Node 22 LTS build image)
- VITE_SUPABASE_URL: https://wxzftqbwjiwzeltgrkfk.supabase.co
- VITE_SUPABASE_PUBLISHABLE_KEY: the dedicated project's active sb_publishable_ key. Never use a database password, secret key or service-role JWT. These variables are build-time values, not Worker runtime bindings.

The deploy command explicitly selects the compiled static assets directory instead of relying on automatic framework detection. Confirm the existing Worker's configuration and build log before changing commands. The repository uses hash navigation; no server-side routing or Worker handler is required. The generated dist/_headers file is supported by Workers Static Assets. Enable the existing workers.dev route in Settings > Domains & Routes for a test release if desired; verify the actual URL and response headers. Disable automatic builds until the release PR passes; enable a deliberate deployment only after settings are complete.

The earlier Pages API creation failed with a Git installation error; the user subsequently created a Worker in another Cloudflare account. The correct Cloudflare account was subsequently connected, and the guarded build and compatibility-date deployment commands were applied on December 10, 2026. Verify the resulting deployment before release. The screenshot identifies eclean.johnvincent-galay.workers.dev as the intended URL; public availability is not verified.

Before signup testing, configure Supabase Authentication URL Configuration to the actual HTTPS preview URL and only explicitly approved redirect URLs. Do not disable email verification merely to bypass a test issue. A real administrator is appointed only after a verified individual account exists; do not create default passwords or auto-promote a user.

## Verification

CI runs Node tests, the production demo build, isolated database regression tests and Chromium public-site smoke tests at 320, 375, 768, 1024 and 1440 pixels. The browser job intentionally has no live database credentials. Review screenshots, confirm keyboard focus and perform role-specific authenticated tests against the hosted preview before approving production use.

Live acceptance gates: anonymous directory via Data API; signup/confirmation/sign-in/sign-out; volunteer profile; organization approval and membership; event creation with required site permission and safety/waste-readiness confirmations; administrator review of those confirmations; registration/capacity/withdrawal; announcements; reschedule/cancel; attendance/completion; reports/CSV/printing; admin review history; authorization isolation; responsive authenticated screens. Test with fictional records only. Optional certificate/service-hour refinements are implemented. Direct private photo upload UI remains deferred; the storage schema is present.

All nine hosted migrations are recorded in GitHub. Do not rerun them. QA Organizer 2 is provisioned as the test administrator; live authenticated acceptance is still required.
