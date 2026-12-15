# Earlier verification for milestones 0–14

See [Milestone 16 verification](milestone-16.md) for current test results and candidate boundaries.

> This report records the pre-merge checks. PRs #18 and #19 subsequently merged into main. See the [updated production baseline](hosted-baseline.md) and [Milestone 15 report](ui-verification.md) for current evidence.

**Both hosting journeys passed in an isolated environment. Hosted acceptance is still open.** A fresh checkout of [ab720a9](https://github.com/johnvincentgalay/eClean/commit/ab720a9e5912ed39fea82cf7fad9507f1f5cb68f) passed installation, audit, unit tests, production build and both browser suites. The documentation and screenshots follow that revision.

[System audit](system-audit.md) · [Demo script](demo.md) · [Reproduce the checks](release.md) · [Known limitations](roadmap.md)

## Review order and deployment

1. [PR #18](https://github.com/johnvincentgalay/eClean/pull/18) includes the [audit](https://github.com/johnvincentgalay/eClean/commit/eb0117b78f79384915591102ca2283f2ba82bb9c) and [database rehearsal](https://github.com/johnvincentgalay/eClean/commit/d464e4632fe48593cef59f8ae0eedb89e27c91be). Its base is main. Candidate 10 is outside hosted history.
2. The [application review](https://github.com/johnvincentgalay/eClean/pulls?q=is%3Apr+head%3Aprototype%2Fcoordination-release) builds on #18. [2eaf224](https://github.com/johnvincentgalay/eClean/commit/2eaf224419ceec5a81d2c9c84b8b1fe1a69a3fe8) contains the application and unit tests. [ab720a9](https://github.com/johnvincentgalay/eClean/commit/ab720a9e5912ed39fea82cf7fad9507f1f5cb68f) adds the integrated browser tests and CI. Review the final diff against main again after the first PR lands.

All milestones below are for review. None was merged or promoted to production during verification. Only milestone 11 proposes SQL changes. The app runs on the nine recorded migrations. The [active Worker and hosted schema](hosted-baseline.md) still correspond to the earlier release. Draft #13 was inspected and left separate.

## Milestone results

Paths for application components are relative to [src](../src). The first column identifies the change set above. Each test result refers to the environment described below.

| Milestone and commit | Inspection, problem and change | Verification and remaining limits |
|---|---|---|
| 0 · eb0117b, d464e46 | Reviewed the repository, providers, open work and original UI. Recorded severity and reproduction steps in [system-audit.md](system-audit.md). | Baseline passed 29 unit, 8 SQL and 10 public browser tests. Signed-in reproduction exposed an ambiguous event relationship. PostgreSQL also rejected authorized organization inserts with a returned row. |
| 1 · 2eaf224 | Hidden panels and mixed tasks complicated navigation. App.jsx, WorkspaceNav.jsx and workspace-navigation.js now separate discovery, activities, hosting, organizations, suggestions, profile and review. | Browser history, direct links, preserved filters and unauthorized route fallback passed. A refresh resets filters. |
| 2 · 2eaf224 | Repeated styles and lengthy cards obscured actions. Consolidated styles.css, shared icons in Icon.jsx, local fonts and the home illustration in public/. | Inspected the public, host and review views. Status uses text as well as color. See the screenshots below. |
| 3 · 2eaf224 | Small screens needed shorter navigation, stacked controls and a predictable focus order. Updated App.jsx, WorkspaceNav.jsx and styles.css. | Overflow checks passed at eight widths. Keyboard checks and six automated accessibility spot checks passed. No comprehensive WCAG or assistive technology audit. |
| 4 · 2eaf224 | Repeated session listeners and unclear next steps affected sign-in. Account.jsx, useSession.js and account-helpers.js centralize session changes, confirmation guidance, profile setup and return navigation. | Local signup, sign-in, profile, reload and sign-out passed. Local email was auto-confirmed. Hosted confirmation, expiry and recovery remain unverified. |
| 5 · 2eaf224 | Long listings obscured enrollment. Directory.jsx, Participation.jsx and usePublicEvents.js add upcoming-first search, detail links, host logistics, safety and a return path after sign-in. | Both host types accepted eligible volunteers. Full and unavailable cases passed. Exact remaining counts stay off until candidate 10 is verified on the target. |
| 6 · 2eaf224 | EventWorkspace.jsx, EventForm.jsx, host-event.js and event-readiness.js replace the failing insert-and-return flow, preserve per-tab drafts and adapt preparation to each activity. | Both hosts submitted successfully on schema 09. Manila scheduling and category validation passed. Rescheduling returns to review. Rejected events can be copied for fresh review. Published content has no general edit path. |
| 7 · 2eaf224 | Organizations.jsx and account-helpers.js separate membership from profile and explain the effect of role changes. | Approval, delegated hosting, removal and loss of management access passed. Owners confirm consent before immediate assignment by ID. There is no invitation inbox. |
| 8 · 2eaf224 | MyActivities.jsx, ParticipantManager.jsx and host-records.js specify the event foreign key, separate history and load participant records on demand. | Both rosters, withdrawal, rejoining, updates, announcements and CSV downloads passed. Hosts allocate offline places manually. No offline personal records are stored. |
| 9 · 2eaf224 | Dashboards.jsx, Metrics.jsx and moderation.js separate counts, review pages and history, show relevant evidence and guard self-review. | Administrator approval, unrelated account denial and self-review handling passed. Suggestion flags record human observations. Two legacy moderation gaps on 09 still need the SQL change below. |
| 10 · 2eaf224 | Completion.jsx, EventPhotos.jsx and LocationSuggestions.jsx retain external links, add optional private photo controls and clarify location safety and review. | Attendance, outcome, certificate and suggestion publication passed. Separate local Storage transfers passed for both host types. Hosted private uploads stay off. |
| 11 · d464e46 | [Candidate 10](../supabase/candidates/20261213181500_eclean_10_review_availability.sql) tightens rejection reasons, former-creator self-review, input validity and organization insert visibility. It adds aggregate availability without roster disclosure. | [SQL tests](../tests/db), concurrent registration and seeded data preservation passed locally. No hosted migration. Readiness text still needs human review. |
| 12 · 2eaf224 | App.jsx defers account code. useSession.js shares one listener. usePublicEvents.js and host-records.js limit unnecessary or stale reads. | Initial JS fell from 510.45 to 473.96 kB before compression. The separate account chunk adds 79.02 kB when needed. No runtime dependencies added. Directory and volunteer lists still need pagination before scale-up. |
| 13 · ab720a9 | Public-only tests missed signed-in regressions. [Browser tests](../browser) add a disposable service stack, separate role sessions, failure recovery and responsive checks. | 13 public and 10 isolated integrated tests passed. Actual hosted sign-ins remain outstanding. |
| 14 · ab720a9 and accompanying documentation | [CI](../.github/workflows/ci.yml) exercises both browser paths. README and guides document setup, [research requirements](paper-alignment.md), roles, release checks and the demonstration. | Clean checkout passed. Production deployment, email and hosted role tests remain separate release steps. |

## Evidence by environment

**Clean application checkout.** Node 24.22.3 installed 47 packages with npm ci. npm audit reported zero known vulnerabilities. All 45 unit tests passed. Vite produced a production build with the static security headers. The unconfigured public build uses fictional demonstration activities.

**Authenticated Chromium.** The service stack used Supabase Auth 2.199.0, PostgREST 14.18 and PostgreSQL 17.12 with migrations 01–09. Playwright forwarded API calls to local services. Fictional accounts used temporary random credentials. The browser ran in America/Los_Angeles to exercise Philippine schedule conversion. Only Storage metadata was simulated in this stack. One test deliberately returned HTTP 403 to verify recovery.

| Scenario | Observed result |
|---|---|
| A · Individual host | A pending submission stayed private. A separate administrator approved it. A volunteer registered and appeared in the host roster. |
| B · Organization | A reviewed group delegated hosting. A nonmember registered for the approved event and the organizer could manage the roster. |
| C · Lifecycle | Announcement, withdrawal, rejoining, rescheduling, renewed approval and cancellation passed. A separate ended fixture supported attendance, report, CSV and certificate checks. |
| D · Authorization | Unrelated users and removed managers lacked protected access. Self-review and the occupied last place were blocked. SQL tests separately covered denied writes, duplicates and restricted attendance. |
| E · Interaction | Tested loading, empty results, success, simulated failure and retry, keyboard navigation, profile return, location review and layout. |

**Database.** A separate temporary PostgreSQL 17.12 cluster used minimal Auth and Storage schemas. All nine regression suites passed before and after candidate 10. The candidate-specific suite also passed. Two concurrent sessions racing for one place produced one registration and one rejection on each schema. Seeded event, profile and registration records were unchanged. Anonymous local PostgREST returned the aggregate for the approved fixture, excluded the pending event and denied direct registration access with HTTP 401.

**Private media.** [Transfer checks](private-media.md) used Storage API 1.109.2 with a local file backend and separately signed synthetic sessions. Uploads and byte-for-byte downloads, draft deletion, invalid type, size and path rejection, permission checks, consent and final locking passed. A separate mobile component exercise covered image conversion, mixed external and private media, participant viewing and certificate printing.

**Hosted, read only.** Cloudflare routed production traffic to Worker version `b4d78a79-d085-4549-95cb-ff28e9fde106` from [3bfdea4](https://github.com/johnvincentgalay/eClean/commit/3bfdea4017f17a0c732e8408b9c5419b745e0581). The site and anonymous events request returned HTTP 200. The sign-in form rendered. Supabase still listed nine migrations. The four designated accounts and expected administrator assignment were confirmed. No hosted test data was created. Secure QA credentials and verified recovery were unavailable. See [hosted acceptance](release.md) before releasing.

## Screen review

Tested public and connected screens at 320, 375, 390, 430, 768, 1024, 1280 and 1440 CSS pixels. Reviewed public images and 39 connected screenshots across 13 views. Keyboard checks covered skip navigation, menu dismissal with Escape and focus return. Six public axe-core checks reported no violations. These checks do not establish complete accessibility conformance.

| Public demonstration | Isolated service stack with fictional records |
|---|---|
| [Desktop home · 1280](screenshots/public-1280.png) | [Administrator review · 1280](screenshots/review-1280.png) |
| [Mobile home · 390](screenshots/public-390.png) | [Host roster · 768](screenshots/participants-768.png) |
| | [Activity details · 320](screenshots/details-320.png) |
