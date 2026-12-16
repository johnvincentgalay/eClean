# Prototype roadmap

## Demonstrate first

Run the [two hosting journeys](demo.md) using fictional accounts. Show a pending submission, a separate administrator's review, public discovery, nonmember registration and the host's private roster. Follow with an announcement, withdrawal, reschedule and cancellation. Use a separate ended event for attendance, outcomes and an optional certificate.

## Before hosted acceptance

- Compare the [recorded baseline](hosted-baseline.md) with the actual Supabase migration list and active Cloudflare build.
- Verify recovery before any hosted SQL change. Review [candidate 10](database-design.md) for stricter moderation, insert compatibility, input constraints and aggregate availability. The frontend supports the existing nine migrations with the availability option off.
- Verify Auth URLs, confirmation delivery, test credentials and strong administrator access. Check the provider's password-protection settings. The recovery UI and local email test are in Milestone 16. Verify the hosted redirect and actual delivery before acceptance.
- Run [release checks](release.md), verify the deployed commit and repeat the role-based demonstration on that deployment. Report hosted evidence separately from isolated checks.

## Decisions and limitations

- **Organization consent.** Current owners confirm consent and add a member by account ID. A later invitation system would need owner-only issuance, recipient acceptance or rejection, cancellation and atomic role changes.
- **Offline participation.** Organizers provide a contact route and allocate offline places themselves. A future roster needs minimal private data, duplicate protection and one capacity check across online and offline places.
- **Editing.** Rescheduling triggers review. A rejected event can be copied for a new submission. Broader changes to published content would require reviewed versions and clear notice to existing registrants.
- **Evidence.** Keep private draft uploads optional until authenticated transfers pass on the intended deployment. External photo links remain supported.
- **Scale.** The prototype targets a small academic demonstration. Directory and registration queries now follow provider page limits. Test larger groups, latency and server-side search before increasing the dataset. See [the remaining release gates](milestone-16.md).

Payments, competitive rewards, emergency response, official permits and replacing municipal services are outside this prototype.
