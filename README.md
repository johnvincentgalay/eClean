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
2. Submit a future activity with safety and participant arrangements. A separate administrator reviews it.
3. Find the approved activity as another volunteer. Registration is automatic while space remains. No organization membership is required.
4. Check the host roster, post updates and record attendance and outcomes after the activity ends.

The [demo guide](docs/demo.md) covers both types of host. All event times use Asia/Manila. Approval covers publication only. Organizers remain responsible for permission, safety and consent.

## Release status

On 14 December 2026 the [hosted prototype](https://eclean.johnvincent-galay.workers.dev) served [746121f](https://github.com/johnvincentgalay/eClean/commit/746121f4304794017eb86c9c1196a84f978f97f5) with nine recorded migrations. The 15 December check confirmed that revision is still live. Milestone 16 builds on open PR #20 and keeps all optional extensions disabled by default. See [deployment evidence](docs/hosted-baseline.md). The SQL in `supabase/candidates` remains separate from hosted history. Never rerun recorded migrations or put privileged keys in browser settings.

- [System audit](docs/system-audit.md) · [Hosted baseline](docs/hosted-baseline.md) · [Database design](docs/database-design.md)
- [Navigation](docs/ui-organization.md) · [Participation](docs/participation.md) · [Moderation](docs/dashboards.md) · [Completion and evidence](docs/completion.md)
- [Research alignment](docs/paper-alignment.md) · [Roadmap and limitations](docs/roadmap.md)
