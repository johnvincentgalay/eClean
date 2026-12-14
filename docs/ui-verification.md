# Milestone 15 · Responsive interface and verification

**14 December 2026** · [Navigation guide](ui-organization.md) · [Reproduce the tests](release.md) · [Pull request for this branch](https://github.com/johnvincentgalay/eClean/pulls?q=is%3Apr+head%3Amilestone%2F15-ux-refinement)

The branch `milestone/15-ux-refinement` starts at [746121f4304794017eb86c9c1196a84f978f97f5](https://github.com/johnvincentgalay/eClean/commit/746121f4304794017eb86c9c1196a84f978f97f5) on main. [9ffeded64d7fedc75d4e2b1f22a8ff0c8a12c8b9](https://github.com/johnvincentgalay/eClean/commit/9ffeded64d7fedc75d4e2b1f22a8ff0c8a12c8b9) contains the tested application and tests. The following commit adds documentation and screenshots. The review branch is separate from [production and its nine migrations](hosted-baseline.md).

## Before and after

The 320 px workspace previously put every destination above the task. The new switcher shows the current section and lets people reach their first action sooner. [See the menu open](screenshots/milestone-15/after/workspace-menu-320.png).

| Before | After |
| --- | --- |
| ![Overview with the full navigation grid above the welcome panel](screenshots/milestone-15/before/overview-320.png) | ![Overview with a single section switcher above the welcome panel and actions](screenshots/milestone-15/after/overview-320.png) |

The full-page images use fictional activities and test accounts. Dates are relative to the run. The two revisions used fresh local fixtures.

| Screen and width | Baseline | Milestone 15 | What to look for |
| --- | --- | --- | --- |
| Home · 1280 px | [Before](screenshots/milestone-15/before/public-1280.png) | [After](screenshots/milestone-15/after/public-1280.png) | Search, activity shortcuts, status and the link to each activity |
| Activity · 320 px | [Before](screenshots/milestone-15/before/details-320.png) | [After](screenshots/milestone-15/after/details-320.png) | Schedule and joining near the top, visible site precautions |
| Overview · 320 px | [Before](screenshots/milestone-15/before/overview-320.png) | [After](screenshots/milestone-15/after/overview-320.png) | Current section, next actions and personal totals |
| Submission · 1280 px | [Before](screenshots/milestone-15/before/create-1280.png) | [After](screenshots/milestone-15/after/create-1280.png) | Three section shortcuts, draft status and explicit confirmations |
| Participants · 768 px | [Before](screenshots/milestone-15/before/participants-768.png) | [After](screenshots/milestone-15/after/participants-768.png) | Event facts, roster, export and announcements |
| Administration · 1280 px | [Before](screenshots/milestone-15/before/review-1280.png) | [After](screenshots/milestone-15/after/review-1280.png) | Queue counts, review evidence, decision note and actions |

[Attendance and completion on desktop](screenshots/milestone-15/after/attendance-1280.png) shows how an organizer records a participant's time, checks completion requirements and submits the outcome.

## Design and files changed

Paths in this table are relative to [src](../src) unless indicated.

| Area | Files | Decision |
| --- | --- | --- |
| Shared presentation | `styles.css`, `Icon.jsx`, root `index.html` and `public/eclean.svg` | Retain local Manrope, forest green and the existing illustration. Reuse 4–24 px spacing, 8 and 14 px corner radii, readable text measures, darker input edges, distinct focus outlines and labeled status indicators. Use a local tab icon. |
| Navigation | `App.jsx`, `Account.jsx`, `WorkspaceNav.jsx` | Keep the desktop sidebar. At an app width of 54rem or less, a button opens the same permitted destinations and sign-out. At 45rem or less, many paired fields and actions stack. Restore focus on Escape, focus the new workspace section and clear a consumed return destination after direct sign-in. |
| Public activities | `Directory.jsx`, `Participation.jsx` | Keep the filter state during navigation. Present time, location, host, capacity, registration and safety in reading order. Help people recover from an empty search or failed request. |
| Volunteer records | `Account.jsx`, `Metrics.jsx`, `MyActivities.jsx`, `LocationSuggestions.jsx` | Prioritize profile setup when needed. Separate next actions from metrics, announcements, attendance, history and certificates. Give suggestions and their workspace distinct accessible names. |
| Submission | `EventForm.jsx` | Keep all fields in one form. Each section link focuses the first unfinished item. Show field errors, draft status and a confirmed discard action. Save only the existing public draft fields per user and tab. Require fresh safety and permission confirmations on return or activity type change. |
| Event operations | `EventWorkspace.jsx`, `ParticipantManager.jsx`, `Completion.jsx` | Lead with review state, Philippine schedule, meeting point and capacity. Group rosters, announcements, attendance, outcomes and rescheduling under descriptive controls. Keep cancellation visible and distinct. |
| Organizations and administration | `Organizations.jsx`, `Dashboards.jsx` | Separate role changes from removal, distinguish event summaries from membership and group review evidence by topic. Show queue counts, history and explicit decision actions. |

[Public tests](../browser/public.spec.mjs), [isolated tests](../browser/isolated.spec.mjs) and [control measurements](../browser/layout.mjs) cover the interactions below. Documentation changes include the README, this report, the screenshot directory, and the guides for authentication, demonstrations, the hosted baseline, the reference design, release, navigation and earlier verification. No application dependency, Supabase migration, schema, policy, role grant, authentication service, lifecycle rule, workflow or production setting changed.

## Verification results

On Linux with Node 24.22.3, Vite 8.4.2, Playwright 1.56.1 and Chromium 156.0.8078.79, the following checks passed.

| Check | Result |
| --- | --- |
| `npm ci` and `npm audit --audit-level=high` | Clean installation. Audit reported zero known vulnerabilities. |
| `npm test` | 45 passed, zero failed or skipped |
| `npm run build` | Production build passed |
| `npx playwright test --config browser/playwright.config.mjs` | 15 passed, up from 13 on the baseline |
| `bash browser/isolated.sh` | 14 passed, up from 10 on the baseline |

The isolated suite ran real local Supabase Auth 2.199.0, PostgREST 14.18 and PostgreSQL 17.12 with migrations 01–09. Local accounts used automatic confirmation. Only Storage metadata was simulated. The browser ran in a US Pacific time zone to exercise Manila scheduling. No unexpected page, console or HTTP errors were observed. The suite deliberately tested invalid login, a registration when full and a simulated directory denial followed by retry.

- **Public and account journeys.** Checked search, combined filters, empty results, reset, unavailable details, signup, sign-in, profile setup, sign-out, reload, selected activity return and direct workspace links.
- **Hosting and review.** Checked individual and delegated organization submissions, approval before publication, nonmember registration, removal of management access, restricted destinations, self-review handling, suggestion moderation, rescheduling, renewed review and cancellation.
- **Participation and records.** Checked the last available place, withdrawal and rejoining, participant lists, announcements, CSVs, attendance, disabled completion, missing consent, outcome publication and certificate visibility. Chromium print emulation checked that the certificate appears without header or action controls and that the page resets afterward. No physical print was made.
- **Failure recovery.** Checked loading, empty, disabled, validation and success states. With only the draft write forced to fail, canceling navigation retained the typed title. Restoring storage saved the next edit, and confirmed discard cleared it.

### Layout and accessibility

The automated width matrix covered **320, 375, 390, 430, 768, 1024, 1280 and 1440 CSS px**. Each width included five public screens and 19 connected states. The run produced 77 screenshots. Visual review included phone, tablet and desktop views, enlarged text, long labels, the open menu and validation errors.

| Group | Views checked at all eight widths |
| --- | --- |
| Fictional preview | Home, directory, activity details, organizer guide and unconfigured signup |
| Connected accounts | Sign-in, signup, profile, overview and workspace navigation |
| Discovery and participation | Directory, activity details, registrations, suggestions and certificate |
| Hosting | Create, validation errors, organizations, organization summary, participants, attendance and completion error |
| Moderation | Review queue with submission and review history |

No page exceeded the 1 px overflow tolerance. The measured controls passed a 44 × 44 CSS px target check with rounding tolerance. These included buttons, navigation links, disclosures, labeled checkbox rows and field boxes. The check also looked for clipped control text outside native editing fields. Inline prose links and the contents of native selects require separate judgment. Review led to changes for long host and category labels, enlarged header text and a duplicate landmark name.

- Tab, Enter, Space and Escape exercised the skip link, menu, focus return and section changes. Browser Back and Forward restored workspace destinations. The active link has a programmatic current state. Labels, hints and errors are associated with controls. Alerts and status regions distinguish failures from routine updates. Decorative icons and artwork avoid redundant descriptions.
- Selected public and account views passed checks with the root text size set to 200%. The public test also emulated reduced motion. This covers text resizing only. Browser zoom and device settings can behave differently.
- Calculated contrast on white was 12.05∶1 for body text, 6.53∶1 for muted text and 3.80∶1 for input borders. White on primary green was 6.32∶1. The focus outline on mint was 6.04∶1. These are selected combinations.
- Local axe-core 4.14.1 reported zero violations in 11 public scans and 19 connected states after fixes. Connected scans ran once per state at the restored viewport. The optional scanner is external to the app and is not part of the default CI run.
- A separate reviewer detected a deliberately undersized 29 px primary button in a disposable copy outside the repository. This check validates that one sizing rule only.

**Accessibility target and limits.** WCAG 2.2 AA remains the target. These checks cannot establish conformance. Screen reader announcements, physical touch devices, Safari, Firefox, full browser zoom and actual printer output still need manual evaluation.

## Bundle impact

Vite sizes for the same unconfigured production build are in decimal kB. Values in parentheses are gzip estimates.

| Asset | Baseline | Milestone 15 | Gzip change |
| --- | ---: | ---: | ---: |
| Initial JavaScript | 473.96 (136.63) | 475.47 (137.01) | +0.38 |
| Initial CSS | 22.83 (6.26) | 33.92 (8.32) | +2.06 |
| Deferred account JavaScript | 79.02 (20.99) | 92.60 (24.29) | +3.30 |
| Deferred account CSS | 0.47 (0.29) | 0.47 (0.29) | 0.00 |

Initial JavaScript and CSS together rose from **142.89 to 145.33 kB gzip**. The account code remains deferred. These numbers exclude HTML, fonts, images and repository screenshots. No new remote asset or runtime package was added. Bundle sizes alone do not measure load time on a phone.

## Remaining limits

Drafts are local to the current tab. When storage fails, the form shows a warning and asks before following in-app links. Same-document Back and Forward can still discard unsaved text, and browsers can suppress unload prompts. Safety declarations never persist in a draft.

Hosted sign-in, mail delivery, recovery redirects and private media transfers were outside this local run. Exact place counts and changes proposed in candidate 10 remain separate. No hosted data was created, no direct deployment was made and no branch was merged. [Earlier verification](verification.md) documents the separate database rehearsal.
