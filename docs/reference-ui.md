# Reference-inspired UI refinement

> Historical milestone notes. See [current navigation](ui-organization.md) and [Milestone 15 comparisons](ui-verification.md) for the current design.

Visual reference: the user-provided Novara landing-page screenshot. Translate its dark hero, high-contrast title, framed information panel, service-card grid and restrained typography into eClean's environmental identity. Do not imitate financial content, pretend there are testimonials, or fabricate impact figures.

Checklist:
- Existing App header, hero, directory, account and organization sections retain their IDs and actions.
- Hero uses an informational participation flow, not fictional analytics; illustrative nature contours are decorative CSS.
- Activity type cards are real filter buttons. Existing search/status/category filtering and reset remain available.
- Consistent local outline SVG icons with text, shared semantic cards, clearly visible borders, 44px primary controls and mobile layouts.
- Workspace navigation keeps existing role gating; dashboard counts remain backend-derived.
- Existing labels, status text, errors, empty states and screen-reader semantics remain. No database, auth, deployment or permission changes.
- Chromium smoke tests include all five existing widths, keyboard access and category shortcuts. Authenticated visual testing and an independent accessibility audit remain outstanding.

New palette uses forest teal, mint and neutral white with modest radii. No third-party UI runtime or remote image dependency is necessary. The reference does not specify dashboard forms or mobile states; these follow existing eClean interactions.
