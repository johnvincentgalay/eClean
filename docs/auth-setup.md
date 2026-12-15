# Development setup and access

## Choose the environment

For public examples, leave both Supabase variables blank. To work against an authorized development project, copy `.env.example` to the ignored `.env.local`, set both values below and restart Vite. The dedicated project is already provisioned through [migration 09](hosted-baseline.md).

| Vite setting | Value |
|---|---|
| `VITE_SUPABASE_URL` | The project's HTTPS origin. The eClean release uses `https://wxzftqbwjiwzeltgrkfk.supabase.co`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | An active public key beginning with `sb_publishable_`. |
| `VITE_ENABLE_EVENT_AVAILABILITY` | Omit until the optional availability RPC is applied and verified. Then set to `true` to request remaining places. |
| `VITE_ENABLE_PRIVATE_EVIDENCE` | Omit for the standard build. Enable with `true` only in an environment prepared to test [private uploads](completion.md). |

Vite compiles these settings into public assets. Keep account passwords, database credentials, secret keys and service-role credentials out of Vite, source control, test reports and browser traces. Rebuild after configuration changes. Use `npm ci` and `npm run dev` at the repository root.

## Sign in and set up a profile

1. Configure the Supabase Auth site URL and allow only intended confirmation redirects. Keep email confirmation enabled where required.
2. Choose **Create account** and use a unique, strong password. If prompted, check the inbox and spam folder, follow the confirmation link and sign in. An unconfirmed sign-in offers a resend action.
3. Open **My profile**, enter a display name of 2–100 characters and save. Registration copies this name to the host's private roster. Later profile edits leave prior registrations intact.
4. On shared devices, choose **Sign out** at the bottom of the workspace navigation. On small screens, tap the current section name to show it. Sign-out targets the current browser session. Sign in again if the session expires.

The app uses one Supabase Auth subscription. Hosted confirmation delivery and recovery redirects need separate verification. Password recovery has no in-app flow in this revision.

## Access by task

| Who | Access |
|---|---|
| Visitor | Browse approved activities and organization information. |
| Signed-in individual | Submit personal events, apply for an organization, suggest locations and register with a saved profile. |
| Organization owner | After approval, manage group events and add consenting people by account ID. Only the owner assigns roles and removes others. |
| Member | See their own membership and leave it. Membership alone gives no event-management rights. |
| Organizer | Manage events and participant records for that approved organization. Removing the role ends this access. |
| Platform administrator | Moderate submissions and view review history and system summaries. This role alone grants no private volunteer roster. |

Members share **My profile → Copy account ID** privately with the owner. Confirm the person agreed to the specific role before adding them. Access begins immediately. There is no invitation inbox or recipient acceptance step.

A trusted operator grants administrator access through `public.platform_admins` only for a verified Auth user ID with project-owner authorization. There is no self-promotion path. QA Organizer 2 received the approved test role on 10 December 2026. Verify current access, a strong password and the target project before hosted testing.
