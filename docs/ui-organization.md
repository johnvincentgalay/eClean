# Navigation and interaction

The public site and workspace use URL fragments. Copy a page's address to return directly. Browser back and forward follow navigation history. Directory search, category and status stay in application state while navigating within the tab. Refreshing the app resets these filters.

| Task | Fragment |
|---|---|
| Home, directory, activity details, organizer guide | `#main`, `#events`, `#activity/<event-id>`, `#organizers` |
| Create an account, sign in or open the workspace | `#signup`, `#account` |
| Overview and personal profile | `#workspace-overview`, `#profile-workspace` |
| My activities and location suggestions | `#participation`, `#location-suggestions` |
| Manage events and submit a new activity | `#event-workspace`, `#event-create` |
| Organizations and memberships | `#organizations-workspace` |
| Administrator review | `#admin-workspace` |

One account can volunteer and host individually. A direct administrator link resolves to the overview for an ordinary signed-in account. Database grants and RLS determine access even if the interface is bypassed.

## Interaction patterns

- Activity cards show essential facts. Details keep preparation and safety visible while longer operational commitments can be expanded. A separate organizer guide covers responsibilities.
- A host form groups event information, participant arrangements and safety. It saves public draft fields per user in this tab when browser storage is available. Leaving and returning requires fresh safety declarations. Submission, discarding or signing out clears the saved draft. A draft does not synchronize across devices.
- Explicit status text accompanies color. Registration confirmations, failures and retries stay near the action. Membership changes, cancellation, finalization and review decisions ask for confirmation.
- Lists and supporting details load by task. Native disclosure controls keep reports, history and participant records out of the primary reading flow until requested.
- For keyboard checks, use the skip link, open the mobile menu and dismiss it with Escape. Verify focus after changing sections. Test at 320, 375, 390, 430, 768, 1024, 1280 and 1440 CSS pixels, including long titles and error states.

See [verification evidence](verification.md) for tested views and limits. The target is WCAG 2.2 AA. Full conformance requires a separate accessibility evaluation.
