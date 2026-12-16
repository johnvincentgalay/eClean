# Testing and release guide

Review [the Milestone 16 branch dependency, release checklist and rollback](milestone-16.md) before changing production. Start from the current upstream `main`. Compare the proposed branch with open pull requests and review [the audit](system-audit.md). Keep hosted Auth, database and storage access out of CI. See [UI verification](ui-verification.md) for Milestone 15 and [the earlier report](verification.md) for the database rehearsal.

## Check a clean checkout

Use Node 22.12 or newer and a checkout without hosted Vite settings for the public browser suite. The [workflow](../.github/workflows/ci.yml) specifies the pinned test runner. Use Chromium installed through Playwright or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a compatible local executable.

```sh
npm ci
npm audit --audit-level=high
npm test
npm run build
npm install --no-save --package-lock=false --no-audit --no-fund @playwright/test@1.56.1
npx playwright install chromium
npx playwright test --config browser/playwright.config.mjs
```

Run the authenticated suite on Linux x86-64 as an ordinary user with PostgreSQL server and client tools, Bash, curl, tar, xz, OpenSSL and sha256sum installed.

```sh
PATH="$(pg_config --bindir):$PATH" bash browser/isolated.sh
PATH="$(pg_config --bindir):$PATH" ECLEAN_QA_CONFIRMATION=1 bash browser/isolated.sh
PATH="$(pg_config --bindir):$PATH" ECLEAN_QA_CANDIDATES=1 bash browser/isolated.sh -g 'M16 C|M16 F|M16 H'
```

The script starts a disposable PostgreSQL cluster, Supabase Auth and PostgREST. It verifies downloaded archives, creates fictional users with temporary credentials and routes the browser's test requests to loopback. It cannot verify hosted redirects, email delivery or Storage transfers. Inspect screenshots in `browser-results/`. For an optional automated accessibility scan of each captured connected screen, set `ECLEAN_AXE` to the absolute path of a trusted local axe-core browser bundle (`axe.min.js`) when running the isolated script. No axe bundle ships with the app. Check the [private media procedure](private-media.md) separately.

For SQL regression tests, follow the database job in the workflow using a **fresh, isolated local PostgreSQL cluster** and the database `eclean_test`. The bootstrap creates test roles, a minimal Auth schema and Storage metadata. Never run it on a linked Supabase project. Apply the timestamped migrations in order, run the baseline suites including `registration-lifecycle.sql`, then run `bash tests/db/concurrency.sh` against that same test database. Rehearse candidate 10 separately and run `tests/db/review-availability.sql` afterward.

## Before changing the hosted database

1. Verify the project reference, actual migration history and schema against the [hosted baseline](hosted-baseline.md). Record pre-change counts and integrity checks without personal data.
2. Verify a recoverable backup or record explicit authorization for an exception. Stop if neither is available.
3. Rehearse the exact candidate SQL on an isolated copy with representative fictional legacy rows. Verify the currently deployed frontend, affected policies, functions, prior records and regression suites.
4. With authorization, apply only the missing reviewed migration once. Never reset hosted data or replay recorded files.
5. Confirm the new history entry, compare existing rows and access restrictions, and test both old and new clients. Record the exact applied SQL under its actual timestamp in `supabase/migrations`. Retire its candidate copy and update CI so it runs once.

## Cloudflare Workers

Use the existing `eclean` Worker linked to `johnvincentgalay/eClean`. Confirm the actual build settings before release. The documented configuration uses repository root, production branch `main`, supported Node 22 LTS and static assets from `dist`.

| Setting | Value |
|---|---|
| Build | `node scripts/check-release-config.mjs && npm run build` |
| Deploy | `npx --yes wrangler@4.172.1 deploy --name eclean --assets ./dist --compatibility-date 2026-12-07` |
| Public Supabase URL | `https://wxzftqbwjiwzeltgrkfk.supabase.co` |
| Public key | Active project publishable key in `VITE_SUPABASE_PUBLISHABLE_KEY` |

Supply `VITE_SUPABASE_URL` and the key as **build-time** settings. Leave optional features off until their [prerequisites](auth-setup.md) are met. Confirm that `dist/_headers` enforces the expected content security policy. The noindex directive does not restrict access.

## Hosted acceptance

Merge only an authorized, verified branch with no conflicts. Check the resulting `main` workflow, identify the active Worker version and match its build commit to that exact revision. Verify [the deployed site](https://eclean.johnvincent-galay.workers.dev), response headers and anonymous directory. Use secure fictional accounts for sign-up, confirmation, sign-in, profile creation, the [demo journeys](demo.md), access denials, exports and sign-out. Check mobile, desktop, keyboard and recovery paths. Record the tested revision and unresolved checks without exposing credentials or private data.
