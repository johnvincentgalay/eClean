# eClean development release

## Hosting

Use the dedicated Cloudflare Pages project linked to johnvincentgalay/eClean. This is a public development preview, not an invitation to submit real participant data. Noindex headers discourage indexing but do not restrict access. Do not enable automatic production or preview deploys until release checks pass.

Cloudflare build settings:
- Production branch: main
- Build command: npm ci && node scripts/check-release-config.mjs && npm run build
- Output directory: dist
- Node version: 22
- VITE_SUPABASE_URL: https://wxzftqbwjiwzeltgrkfk.supabase.co
- VITE_SUPABASE_PUBLISHABLE_KEY: the active publishable key from that project's API Keys settings, beginning with sb_publishable_. Never use a database password, secret key or service-role JWT.

The API attempt to create the Git-linked project returned Cloudflare error 8000011 (Pages Git installation). Authorize the repository in Cloudflare's GitHub import workflow; do not alter existing hosting projects. After authorization, configure these values, confirm the actual assigned URL and perform a manually approved build.

Before signup testing, configure Supabase Authentication URL Configuration to the actual HTTPS preview URL and only explicitly approved redirect URLs. Do not disable email verification merely to bypass a test issue. A real administrator is appointed only after a verified individual account exists; do not create default passwords or auto-promote a user.

## Verification

CI runs Node tests, the production demo build, isolated database regression tests and Chromium public-site smoke tests at 320, 375, 768, 1024 and 1440 pixels. The browser job intentionally has no live database credentials. Review screenshots, confirm keyboard focus and perform role-specific authenticated tests against the hosted preview before approving production use.

Live acceptance gates: anonymous directory via Data API; signup/confirmation/sign-in/sign-out; volunteer profile; organization approval and membership; event review; registration/capacity/withdrawal; announcements; reschedule/cancel; attendance/completion; reports/CSV/printing; admin review history; authorization isolation; responsive authenticated screens. Test with fictional records only. Direct private photo uploads and optional certificate/service-hour refinements are not implemented yet.

All six hosted migrations are recorded in GitHub. Do not rerun them. No deployment or real account creation is implied by this PR.
