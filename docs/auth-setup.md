# Development setup and access

## Choose the environment

For public examples, leave both Supabase variables blank. To work against an authorized development project, copy `.env.example` to the ignored `.env.local`, set both values below and restart Vite. The dedicated project is already provisioned through [migration 09](hosted-baseline.md).

| Vite setting | Value |
|---|---|
| `VITE_SUPABASE_URL` | The project's HTTPS origin. The eClean release uses `https://wxzftqbwjiwzeltgrkfk.supabase.co`. |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | An active public key beginning with `sb_publishable_`. |
| `VITE_ENABLE_EVENT_AVAILABILITY` | Omit until the optional availability RPC is applied and verified. Then set to `true` to request remaining places. |
| `VITE_ENABLE_PRIVATE_EVIDENCE` | Omit for the standard build. Enable with `true` only in an environment prepared to test [private uploads](completion.md). |
| `VITE_ENABLE_HOST_FEEDBACK` | Keep off on 09 and 10. Requires Candidate 11 and its acceptance checks. |
| `VITE_ENABLE_EVENT_DOCUMENTS` | Set to `true` with [candidate 13](../supabase/candidates/20261217163000_eclean_13_event_documents.sql). See [setup and testing](event-documents.md). |
| `VITE_ENABLE_LOCATION_EVIDENCE` | Keep off until 11 and 12, host feedback and private site transfers have been verified. |

Vite compiles these settings into public assets. Keep account passwords, database credentials, secret keys and service-role credentials out of Vite, source control, test reports and browser traces. Rebuild after configuration changes. Use `npm ci` and `npm run dev` at the repository root.

## Sign in and set up a profile

1. Configure the Supabase Auth site URL and allow only intended confirmation redirects. Keep email confirmation enabled where required.
2. Choose **Create account** and use a unique, strong password. If prompted, check the inbox and spam folder, follow the confirmation link and sign in. An unconfirmed sign-in offers a resend action.
3. Open **My profile**, enter a display name of 2–100 characters and save. Registration copies this name to the host's private roster. Later profile edits leave prior registrations intact.
4. On shared devices, choose **Sign out** at the bottom of the workspace navigation. On small screens, tap the current section name to show it. Sign-out targets the current browser session. Sign in again if the session expires.

The workspace uses one Supabase Auth subscription. The production provider settings inspected on 15 December have email enabled, sign-up open and automatic confirmation off. A local mail sink verified confirmation, resend and recovery with fictional users. Hosted confirmation and recovery delivery remain untested.

### Password recovery

Use **Sign in → Forgot password?**. The same acknowledgement is used for known and unknown accounts. Open the latest email once and confirm the account on screen. Enter matching passwords of at least eight characters. After success choose **Back to sign in**. An expired link, a reload after consuming the link or reuse of an email requires a fresh request.

In Supabase Auth → URL Configuration, verify the site URL and explicitly allow `https://eclean.johnvincent-galay.workers.dev/?reset=1`. Keep the implicit email template’s provider confirmation URL and redirect destination. Never allow arbitrary preview origins. In the isolated stack use `http://127.0.0.1:4174/?reset=1`. Port 5173 is available for local development with a dedicated development project. Never enter real accounts in the test stack.

The callback removes the fragment before the regular SDK starts and uses an in-memory, non-refreshing client. The workspace session is never used to validate a reset. The provider verifies the one-time email link and enforces its password policy. Signing out the temporary recovery session does not sign out other devices. Check the hosted password policy separately.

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
