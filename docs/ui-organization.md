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

## Moving between tasks

The desktop workspace keeps a left sidebar with a marked current link. At 54rem and below, a single button displays the current section. Open it to see the same destinations and **Sign out**. Use Tab to reach a link, Enter to follow it or Escape to close the list and return focus to the button. Short desktop windows let the sidebar scroll with the page.

Following a link moves focus to the workspace content. Browser Back and Forward restore the selected section. The skip link bypasses both the public header and the workspace navigation. The public menu and section menu are separate so a person can switch tasks without leaving the workspace.

## Interaction patterns

- Activity cards show the type, status, date, host, meeting point and capacity. On a phone, the schedule and registration panel now precede the longer instructions. Details keep preparation and safety visible while longer operational commitments can be expanded. A separate organizer guide covers responsibilities.
- The submission checklist shows how many items are left in event information, participant arrangements and safety. Select a section to focus the first unfinished control or revisit a completed section. It saves public draft fields per user in this tab when browser storage is available. Leaving and returning requires fresh safety declarations. Submission, discarding or signing out clears the saved draft. Changing activity type also clears confirmations. If storage fails, the form warns before following an in-app link. Browser history and closing a tab can still discard unsaved text. Drafts do not synchronize across devices.
- Explicit status text accompanies color. Registration confirmations, failures and retries stay near the action. Membership changes, cancellation, finalization and review decisions ask for confirmation.
- Lists and supporting details load by task. Native disclosure controls keep reports, history and participant records out of the primary reading flow until requested.
- For keyboard checks, use the skip link, open the mobile menu and dismiss it with Escape. Verify focus after changing sections. Test at 320, 375, 390, 430, 768, 1024, 1280 and 1440 CSS pixels, including long titles and error states.

See the [Milestone 15 report](ui-verification.md) for tested views and limits. The target is WCAG 2.2 AA. Full conformance requires a separate accessibility evaluation.
