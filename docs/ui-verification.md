# Milestone 7 — UI/UX verification

> Historical milestone notes. See [current navigation](ui-organization.md) and [verification evidence](verification.md) for this revision.

The design retains eClean's existing green/white palette. Public event cards separate category, lifecycle status, schedule, capacity, organizer and actions. The directory includes activity status filters, reset and refresh. The workspace has a desktop sidebar and compact mobile navigation; privileged sections appear only when the existing account role allows them. Navigation uses URL fragments and keeps profile forms mounted; other workspace panels remount when selected. Unsaved entries in those panels may be lost when navigating away.

No database permissions or schema changes are introduced. Role-based visibility in the interface is a convenience; database authorization remains authoritative.

## Automated checks

- Unit tests for workspace availability and fragment resolution, event status classification and filtering.
- Existing frontend build and database regression suite.

## Browser checks required before release

- At 320, 375, 768, 1024 and 1440 CSS pixels, check overflow, form labels, cards, navigation, focus outlines, touch targets and text zoom.
- Using test accounts, check ordinary volunteer, organization owner, organizer and administrator workspaces; ensure unauthorized destinations are not shown and a direct fragment cannot bypass authorization.
- Test keyboard navigation, browser back/forward, direct links to participation, and mobile return to overview.
- Verify event search, reset, refresh, error retry, empty states and registration closure for past/canceled/completed events.
- Exercise signup/sign-in, membership, reviews, attendance, CSV downloads and certificate printing with hosted Supabase.
- Check contrast and screen-reader announcements. CSS and unit checks alone are not an accessibility audit.

No real browser visual or assistive-technology audit is claimed by this PR.
