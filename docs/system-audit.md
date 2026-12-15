# eClean system audit • 13 December 2026

For the current release assessment, see [Milestone 16](milestone-16.md). The entries below describe an earlier baseline.

## Milestone 0 baseline

The upstream main ref resolved to [3bfdea4](https://github.com/johnvincentgalay/eClean/commit/3bfdea4017f17a0c732e8408b9c5419b745e0581). The only open PR was [draft #13](https://github.com/johnvincentgalay/eClean/pull/13), with no open issue returned. It diverges before individual hosting. Reuse its two-slot evidence design while retaining existing links and the current completion RPC. Do not merge that branch or replay its SQL.

Reviewed all tracked areas including React views and helpers, React/Vite entry and styles, hash navigation, workflow files, release guard, static headers, schema history, timestamped migrations, authorization fixtures, research traceability and release notes. The application already supported both host types. The safest order is to fix authorization and broken participation, separate workspace tasks, then exercise discovery through completion together.

Clean install on Node 24 succeeded using a writable npm cache. 29 unit tests, 8 isolated PostgreSQL suites and 10 public Playwright tests passed. Production build passed with a 510.45 kB JavaScript chunk warning. npm audit reported zero known vulnerabilities. Visual inspection showed two screens of introductory content before the directory on narrow displays. Passing public tests missed the authenticated failure below.

## Findings and verification plan

| Priority | Observation and affected code | Expected behavior and repair | Verify |
|---|---|---|---|
| High | Chromium with local Auth and PostgREST reproduced an ambiguous events embed from Participation.jsx. Migrations 03 and 09 leave two foreign keys. | My activities must load for both host types. Specify the event_id relationship and isolate suggestions. | Sign in, register and inspect both kinds of event. |
| High | Migration 06 accepts a rejection reason in the review RPC but legacy direct status updates can omit it. Migration 09 checks current manager access rather than original creator in some organization reviews. | Enforce a reason and self-review restrictions in the database, including former organizers. Keep an audit trail. | Test RPC, direct writes and revoked membership with real Postgres roles. |
| High | PostgreSQL 17 rejected authorized organization submissions when EventWorkspace.jsx requested a returned ID. The staff_events lookup cannot see the new row yet. | Use plain insertion and reload on schema 09. Rehearse direct policy checks on the proposed row. | Create as a delegated organizer on 09 and test RETURNING separately on the candidate. |
| High | Registration uses a row lock and unique key but the original tests do not race independent connections. | A last place must go to at most one person. | Race two sessions and verify the committed registrations. |
| High | EventWorkspace.jsx requires a collection service even without waste and loses drafts on navigation. | Keep required safeguards truthful by category, persist edits per account and reconfirm before submitting. | Try a non-collection event, invalid times, navigation, rejection and reschedule. |
| Medium | App.jsx, Participation.jsx and Account.jsx mount hidden subtrees and create one auth listener per card. Failure in an unrelated query can block an entire view. | One session owner, task-specific reads, clear recovery, no secret-bearing logs. | Inspect auth transitions, subscriptions, loading states and denied routes. |
| Medium | Public cards contain long details but have no shareable URL, no profile return path and no trusted remaining count. Default lists closed events first. | Prioritize upcoming events, show essentials and safety before joining. Never infer capacity from a volunteer's restricted rows. | Direct link, back, full event, incomplete profile, withdrawal and failed request. |
| Medium | Navigation combines organizations with profile and suggestions with registrations. CSS repeats rules that compete at breakpoints. | Dedicated hash destinations, keyboard focus and coherent layout from 320 through 1440 pixels. | Render public and authenticated views at eight widths. Inspect focus and contrast. |
| Medium | EventWorkspace.jsx, Completion.jsx and Dashboards.jsx read hidden records, cap or mix queues, and obscure failed requests. | Load on demand, separate decisions and counts, guard self-review, explain disabled actions, filter rosters. | Exercise host, unrelated user and administrator. Verify counts against fixtures. |
| Medium | Private paths in migrations 08–09 have no matching main UI. Draft #13 drops external entry. | Keep private storage optional and consent-bound. External links must continue to work. | Exercise transfers via Storage API and distinguish these from SQL metadata tests. |
| Medium | Member assignment is immediate by account ID. Readiness and arrangements use free text. | Explain consent and role changes, require human review. Avoid fabricating consent, offline identities or historical field values. | Owner and unrelated-account checks, legacy text rendering, clear limits in demo guide. |
| Release | Browser CI covers only anonymous demo pages at five widths. Some design docs predate deployed migrations. | Exercise role transitions and isolate candidate SQL from hosted history. | Run CI-equivalent checks from a clean tree and document evidence by environment. |

## Hosted boundary

The provider returned nine migrations through 20261210074920, 13 RLS-enabled public application tables, the two registration foreign keys, a private eclean-event-evidence bucket (5 MiB JPEG/PNG/WebP, read/insert/delete policies), and all four designated fictional QA accounts confirmed with profiles. Only the designated test administrator had an admin row among those accounts. No upcoming approved events were found at inspection. No individual identifiers or credentials are recorded here.

The Supabase security advisor flagged disabled leaked-password protection. An owner should review available Auth protections and verify strong QA credentials in a secure environment. Password strength cannot be determined from account existence. Recovery redirects, QA credentials and a recoverable backup were not verified. No changes to hosted data, permissions, Auth settings or storage are required for this audit. The Worker responded over HTTPS with the expected CSP and noindex headers.
