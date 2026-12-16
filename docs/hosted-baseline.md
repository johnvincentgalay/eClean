# Hosted development baseline

## Production check after PR #20 merge — 15 December 2026

PR #20 merged to `main` as [b6259d679a3cf436ce0eeca9071a413a08a2946b](https://github.com/johnvincentgalay/eClean/commit/b6259d679a3cf436ce0eeca9071a413a08a2946b). Cloudflare Workers Build `c6cacd23-c9ff-464e-85ad-eec4f681e1bd` completed successfully for that exact `main` commit. Deployment `c8452f73-cb99-47a8-8c2e-580f2e7e1eeb` assigns 100% of production traffic to Worker version `f1e4dc3d-66bc-4880-a430-74bf85046909` (version 14). The build trigger watches `main`; merging PR #21 will automatically build and deploy another production version.

The latest recorded Supabase read-only inspection before the PR #20 merge found the nine migration records below. PR #20 did not change database files, and PR #21 remains unmerged; no hosted SQL or migration write has been made in this release. Treat 01–09 as the last recorded hosted migration baseline, not as a new post-merge migration readback. The current Auth redirect allowlist and real confirmation/recovery email delivery remain unverified. No hosted Auth or feature-flag setting was changed.

The deployed Worker version metadata retains the existing content security policy, frame denial, no-sniff, referrer and noindex headers. The build used the dedicated Supabase URL and a public publishable key; optional feature flags were not configured.

## Production check on 14 December 2026

[PR #18](https://github.com/johnvincentgalay/eClean/pull/18) merged as `383aa10` and [PR #19](https://github.com/johnvincentgalay/eClean/pull/19) merged as [746121f](https://github.com/johnvincentgalay/eClean/commit/746121f4304794017eb86c9c1196a84f978f97f5). GitHub reported successful [validation, database and browser jobs](https://github.com/johnvincentgalay/eClean/actions/runs/49258759017) and a successful [Workers build](https://github.com/johnvincentgalay/eClean/runs/151547997044).

Cloudflare deployment records showed Worker version `7f7679a2-e2e7-429a-b831-a9b26e07e946` receiving 100% of production traffic. The build linked that version to the same full commit. Supabase listed exactly the nine migrations below. Candidate 10 remains outside that history. This read-only check establishes the baseline for the [Milestone 15 interface changes](ui-verification.md).

## Earlier inspection on 13 December 2026

The dedicated eClean Supabase project is `wxzftqbwjiwzeltgrkfk`. The 10 December baseline reported Singapore (`ap-southeast-1`), `ACTIVE_HEALTHY` and PostgreSQL 17.12. The 13 December inspection confirmed these nine migration records against [repository history](../supabase/migrations).

1. `20261210021103_eclean_01_auth_organizations`
2. `20261210021105_eclean_02_events`
3. `20261210021107_eclean_03_participation`
4. `20261210021109_eclean_04_completion`
5. `20261210021207_eclean_05_initial_security_indexes`
6. `20261210022040_eclean_06_admin_dashboard`
7. `20261210053756_eclean_07_optional_records`
8. `20261210070311_eclean_08_private_media`
9. `20261210074920_eclean_09_individual_event_hosts`

Earlier [PR #14](https://github.com/johnvincentgalay/eClean/pull/14) restored migration 08 to repository history and paired migration 09 with individual hosting. Its recorded frontend, database and public browser jobs passed at that stage.

All 13 public application tables had row-level security enabled. The private `eclean-event-evidence` bucket had read, insert and delete policies, a 5 MiB limit and JPEG, PNG and WebP types. The four designated QA accounts were confirmed with profiles. Only QA Organizer 2 had administrator status among those accounts. The inspection found no approved upcoming events.

The [Cloudflare Worker](https://eclean.johnvincent-galay.workers.dev) responded with HTTPS 200, a content security policy and a noindex directive. Deployment and build records linked version `b4d78a79-d085-4549-95cb-ff28e9fde106` at 100% traffic to [main commit 3bfdea4](https://github.com/johnvincentgalay/eClean/commit/3bfdea4017f17a0c732e8408b9c5419b745e0581). These observations describe the earlier deployment.

## Remaining checks

Hosted QA passwords and a recoverable backup were unavailable for verification. The latest recorded Auth advisor flagged disabled leaked-password protection; confirm whether the project's plan supports it and enable it before a wider pilot if available. Verify the exact production redirect allowlist, signup confirmation, resend and password-recovery delivery with approved fictional accounts. Check the hosted Auth password policy and use a strong administrator password. Authenticated workflows and real Storage transfers still require hosted acceptance.

Do not replay migrations 01–09, apply the historical `supabase/schema` drafts or merge draft PR #13 to install private storage. [Candidate 10](../supabase/candidates) is outside hosted migration history. Follow the [release procedure](release.md) before applying any change. The audit made no hosted data or schema changes.
