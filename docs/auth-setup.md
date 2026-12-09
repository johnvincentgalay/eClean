# Authentication and organizations — development setup

This branch contains a schema draft and UI; no hosted project has been created or changed.

1. Use a dedicated eClean Supabase development project (not a project for another application). Configure email/password authentication, email confirmation and allowed redirect URLs for the local development site.
2. On an isolated development database, review and run the SQL in `supabase/schema/01_auth_organizations.sql`. It expects a fresh schema. Before release, generate a proper CLI migration, run Supabase advisors and test against the real Auth/Data API.
3. Copy `.env.example` to `.env.local` and enter the development project's URL and publishable key. Never place a secret or service-role key in a Vite environment variable.
4. Run npm install, npm test, npm run build and npm run dev. Verify sign-up, confirmation, sign-in, sign-out and profile creation with fictional accounts.
5. To designate a test administrator, a trusted database operator can insert that confirmed test account UUID into public.platform_admins. There is deliberately no client-side admin promotion.
6. Sign in as an ordinary user, submit an organization, then sign in as the test admin and approve it. Sign in as its owner, add a consenting test user by their shared account ID, change the role, remove or leave membership. Check that unrelated users cannot read membership or alter approval.
7. Do not use actual participant records until security, privacy, recovery and production configuration have been reviewed.

Owner = organization creator. Added memberships are scoped to a single organization. Direct addition requires the recipient to share their ID and agree outside the system; a formal invitation workflow can be considered later. Rejected organizations are not public; resubmission and review notes/history are deferred. No event registrations or attendance are implemented here.
