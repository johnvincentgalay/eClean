# Review and reporting

Choose **Review and confirm events** on the administrator overview, or open **Administration**. The Events queue opens first. Pending organizations, events and location suggestions appear in separate queues, oldest first. Each page shows up to ten items. **Review history** shows recent decisions first. Refresh before retrying an uncertain decision.

## Review checklist

1. Check the host, purpose, public meeting point, Manila schedule and capacity. Review eligibility, guardian arrangements, supplies, public contact, accessibility, offline arrangements, first aid and supervision. Older events may contain these in free text.
2. Check site permission, safe access, weather decisions, protective equipment, hazard referral and the category-specific handover or site plan. Decline an incomplete submission and explain what should change. Approval authorizes publication only. The organizer remains responsible for permissions and site safety.
3. Download any [hosting documents](event-documents.md) and check them before selecting **Confirm and publish**. Verify the title and Philippine schedule in the prompt. Ask another administrator to review an event you created or manage. A schedule that has already started cannot be approved.
4. For location suggestions, use **Duplicate**, **Misleading**, **Potential hazard** or **Privacy concern** if appropriate. These are human judgments saved as prefixes in review notes. They do not automatically reject a suggestion or detect hazards.
5. Confirm the action and check history. Rejections require an explanation. Omit private details from notes. Submitters can see status, while decision notes remain administrator-only.

The review RPC validates administrator access and rejection reasons. On hosted migration 09 a legacy direct update can bypass the reason check, and a former organizer who is also an administrator can lose the manager-based self-review restriction. [Candidate 10](database-design.md) addresses both at the database layer. History covers decisions recorded since migration 06.

## Read the numbers

`dashboard_metrics` returns aggregates for the signed-in volunteer, one authorized organization or the whole platform for administrators. Pending counts are separate from the displayed page size. Active registrations count rows still marked registered, including past events. A volunteer can have more than one registration. Confirmed service minutes count present attendance on completed events. When totals fail to load, retry instead of interpreting the error as zero.

**Download summary CSV** exports aggregates. Participant and attendance CSV files are separate host records and must remain private.
