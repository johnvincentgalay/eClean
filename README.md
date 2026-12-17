# eClean

eClean helps people in Iligan City organize cleanup drives, tree planting, recycling campaigns and other environmental activities. This academic prototype uses React, Vite, Supabase Auth, PostgreSQL and private Supabase Storage. Cloudflare Workers serves the static build.

## Run locally

Use a supported Node.js release at or above 22.12.

```sh
npm ci
npm run dev
```

Open the address Vite prints. With both Supabase settings blank, the directory shows fictional examples. For signing in and saving records, follow [development setup](docs/auth-setup.md). Use fictional data only.

```sh
npm test
npm run build
npm audit --audit-level=high
```

Start with [Milestone 16 readiness, test evidence and release gates](docs/milestone-16.md). See the [Milestone 15 report and screenshots](docs/ui-verification.md) for interface checks and [earlier verification](docs/verification.md) for the database rehearsal. The [release guide](docs/release.md) separates isolated tests from hosted acceptance.

## Try the workflow

1. Save a display name. Host as an individual, or register an organization and wait for its approval.
2. Submit a future activity with safety and participant arrangements. Attach [hosting documents](docs/event-documents.md) when enabled. A separate administrator selects **Review and confirm events** and then **Confirm and publish**.
3. Find the approved activity as another volunteer. Registration is automatic while space remains. No organization membership is required.
4. Check the host roster, post updates and record attendance and outcomes after the activity ends.

The [demo guide](docs/demo.md) covers both types of host. All event times use Asia/Manila. Approval covers publication only. Organizers remain responsible for permission, safety and consent.

## Release status

PR #20 merged to `main` on 15 December 2026 as [b6259d6](https://github.com/johnvincentgalay/eClean/commit/b6259d679a3cf436ce0eeca9071a413a08a2946b). Cloudflare successfully built and deployed that commit; Worker version `f1e4dc3d-66bc-4880-a430-74bf85046909` currently receives 100% of production traffic. PR #21 contains the next frontend and readiness changes, but merging it will automatically deploy to production. Keep it unmerged until the production Supabase Auth redirect and real confirmation/recovery email tests pass. The latest recorded hosted migration baseline is 01–09; candidate migrations 10–12 remain separate and have not been applied. Optional feature flags remain off by default. See [deployment evidence](docs/hosted-baseline.md). Never replay recorded migrations or put privileged keys in browser settings.

- [System audit](docs/system-audit.md) · [Hosted baseline](docs/hosted-baseline.md) · [Database design](docs/database-design.md)
- [Navigation](docs/ui-organization.md) · [Participation](docs/participation.md) · [Moderation](docs/dashboards.md) · [Completion and evidence](docs/completion.md)
- [Research alignment](docs/paper-alignment.md) · [Roadmap and limitations](docs/roadmap.md)
