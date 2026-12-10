# Development roadmap

## Prototype objective

Demonstrate a working cleanup-drive coordination system in which individuals or organizations can create activities, administrators can review them, and users can register as volunteers.

## Core acceptance workflow

1. **Individual account:** sign up, sign in and save a display name.
2. **Organization:** register any organization; an administrator reviews it; an approved owner can add members and assign organizer roles.
3. **Event creation:** an individual creates an event under their own account, or an approved organization owner/organizer creates one for that organization. The organizer confirms any required site-owner/barangay permission, safe site access, weather checks, supervision, appropriate protective equipment, hazardous-waste referral and waste segregation/handover arrangements.
4. **Event review:** every new event is submitted as pending. The administrator can review the organizer's safety and waste-readiness confirmations alongside the event details. Only an administrator can approve or reject it.
5. **Public discovery:** approved events appear in the public directory.
6. **Volunteer registration:** a signed-in user registers directly for an approved event without joining its host organization. Registration is automatic while capacity remains; users can withdraw before the event starts.
7. **Host management:** the event host sees the participant list and can publish in-app announcements, reschedule or cancel the event.
8. **Demonstration:** verify the full workflow with separate individual-host, organization-host, volunteer and administrator accounts.

## Supporting features

- Attendance and optional service-minute records.
- Event completion summaries and optional certificates.
- Private before-and-after evidence, subject to authenticated browser/API verification.
- Moderated suggestions for possible activity locations.

## Deliberately out of scope for this prototype

- Gamification, points, badges and competitive leaderboards.
- Payments, email sending, push notifications and external government integrations.
- Official permit issuance, hazardous-waste handling instructions or replacing barangay/city waste services.
- Large-scale analytics and production-grade operational monitoring.

## Release gates

- Frontend tests and production build pass.
- Database authorization tests cover both individual and organization hosts.
- Hosted development migration history matches the repository.
- Browser verification uses separate test accounts and confirms that pending events remain private, approved events are public, volunteers can register without membership, hosts can see only their own participants, and required organizer readiness confirmations are saved and displayed.
- No real participant data or production secrets are used during prototype testing.
