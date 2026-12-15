# Research alignment

The revised November 2026 paper *Addressing Trash Pollution in Iligan City Through an Organization-Led Community Cleanup Coordination Platform* describes the proposed solution and its safety, governance and inclusion requirements on pages 11–12. The project owner later allowed individuals to host directly. The prototype demonstrates coordination workflows. It provides no field evidence of environmental impact.

| Requirement | Where to demonstrate it | Limit to explain |
|---|---|---|
| Individual and organization participation | [Account and roles](auth-setup.md), Organizations, Manage events | Formal and informal groups require approval. An owner confirms consent before direct role assignment. No in-app invitation or acceptance. |
| Event planning and safety | `EventForm.jsx`, `event-readiness.js`, activity details and administrator review | Permission confirmation is enforced in PostgreSQL. The form checks eligibility, guardian arrangements, contact, access, offline route, first aid, supervision and preparations. Reviewers inspect the text. The system cannot verify facts at the site. |
| Category-specific plans | Event information and Safety and site care | Cleanup requires segregation and handover. Planting requires tool and seedling care. Recycling requires accepted materials and a responsible recipient. Other activities explain their actual material needs. |
| Approval before discovery | [Moderation](dashboards.md), Explore activities, review history | Approval covers publication. The host remains responsible for permits, safety and guardian consent. Rescheduling requires a new review. |
| Open volunteer registration | [Participation](participation.md) and My activities | A saved profile and available capacity are required. Organization membership is optional. Age and consent checks remain with the host. |
| Inclusion | Public organizer contact, accessibility and offline route | Hosts set aside offline capacity manually. No digital offline roster or automatic reconciliation. |
| Communication | Participant list, in-app announcements, schedule history and cancellation | Refresh to see another user's updates. No email or push notifications about events. |
| Documentation | [Completion](completion.md), attendance CSV, optional time, outcome and certificate | Only present volunteers qualify for optional certificates. Reports are host statements. Private images need target-environment verification. External links follow the provider's access rules. |
| Community suggestions | Location suggestions and administrator review | Approximate public sites, optional consented HTTPS links and human review flags. No automatic hazard detection, event creation or cleanup commitment. |

eClean does not issue government permits, handle emergencies, replace local waste services, process payments or rank volunteers. Use the [fictional demonstration](demo.md) to separate software behavior from research claims.

## Milestone 16 traceability

The coordination requirements on pp. 11–12 are exercised by the two end-to-end scenarios in [isolated Playwright tests](../browser/isolated.spec.mjs). Each follows one event from application to registration by a nonmember, announcement, attendance, recorded outcome, and participation certificate. Correction copies keep moderation decisions intact. The proposed SQL limits disclosure to an explicit host-facing reason. The private site evidence proposal separates an administrator’s review copy from a public external link. Neither target capability is active on schema 09.

The outcome form distinguishes measured and estimated quantities and leaves unavailable data unknown. Waste amounts and handover destinations are reported by hosts. No validation of environmental impact or participant satisfaction was performed. See [Milestone 16](milestone-16.md) for evidence and limitations.
