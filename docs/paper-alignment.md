# Research-to-prototype alignment

Source: *Addressing Trash Pollution in Iligan City Through an Organization-Led Community Cleanup Coordination Platform*, revised November 2026, proposed solution and safety/governance/inclusion (pp. 11–12). The paper describes a concept, not completed fieldwork or measured impact. Individual hosting is retained by later project-owner decision.

| Proposed requirement | Prototype implementation / remaining limit |
|---|---|
| Individual account, organization review and authorized organizer roles | Supabase Auth, profiles, organization review, owner-managed consenting members by account ID; actual invitation/acceptance workflow is not implemented. |
| Event purpose, location, dates, eligibility, capacity, supplies, contact, permissions, safety and handover | EventWorkspace form and existing events columns. Eligibility, contact, accessibility/offline route, first aid and supervision are saved in participant_instructions; paper-alignment form validates these on the client. Existing events are preserved. |
| Administrator review before publication | Review queue, decisions, history and public approved-event directory. Approval is not a permit or certification. |
| Independent volunteer registration | Automatic registration within capacity and withdrawal; no membership needed. Eligibility is organizer-declared guidance, not automated age/consent verification. |
| Organizer-assisted offline route | Public contact and offline instructions are required. Offline participants are arranged manually by the organizer; no offline registration database entry or capacity reservation is implemented. |
| Participant lists, announcements, changes, cancellations | Host workspace, updates and registration list. |
| Attendance and optional records | Organizer-confirmed attendance, optional service minutes and certificates, CSV and print. |
| Before/after documentation | Outcome summary and optional external HTTPS photo links with consent; direct private uploads remain deferred in PR #13. |
| Community location suggestions | Approximate public location and description, optional consented external photo link, admin approval/rejection. No duplicate/hazard detection automation or official referral integration. |
| Safety, privacy, inclusion | Readiness checklist, organizer responsibilities, no hazardous-waste handling, public instructions and role-scoped records. No guardian identity collection; consent handled by organizers. External links are not private or content-verified. |
| Exclusions | No gamification, no official permits, no emergency reporting or substitution for municipal services. |

## Demo acceptance

Use fictional events only, clearly marked as demonstrations. QA Organizer 2 is the administrator; QA Organizer 1 is the individual/organization host. Use separate volunteer accounts. Sign in and review the pending organization, submit an individual event and an organization event, review both, register a volunteer without membership, refresh the host list, then test withdrawal. Verify pending events are not public, capacity is enforced, and unrelated accounts cannot read private participant lists. Use a strong administrator password. Do not represent a fictional event as a real invitation to attend.

## Verification boundary

No database migration is necessary for these form and presentation changes. Nine hosted migrations are preserved. Required participant fields and optional photo-link consent are validated in the client, not new database-enforced requirements. The isolated SQL suite and public browser smoke tests do not establish live authenticated acceptance. Paper research observations and findings remain separate from prototype functionality.
