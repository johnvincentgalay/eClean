# Prototype UI organization

The existing forest-teal identity, SVG icons, backend permissions and academic scope remain unchanged.

- Information architecture: public discovery and the account workspace are separate hash-addressable views. Public filters remain mounted; browser back/forward works. Workspace subsections use the existing role-aware navigation.
- Hick's law and progressive disclosure: distinguish the host's event list from creating an event; keep the creation draft mounted when switching these two views. Successful creation resets the form and returns to the list.
- Gestalt proximity and common region: event form groups event information, participant arrangements, safety/waste management. Start/end date fields are paired on larger screens. Roster rows and review facts use clear borders.
- Visual hierarchy: primary creation/registration actions, secondary navigation and explicit destructive/rejection actions. Status labels retain text, not color alone.
- Responsive design: one-column forms on narrow screens, controls at least 44px where existing button styles apply, clear focus outlines, no hidden mandatory fields during submission. Preserve native form labels and validation.
- Scope: no database migration, dependencies, or permission changes. Browser checks use the public demo mode; authenticated forms and visual consistency still require a real-browser manual review. This is not a WCAG conformance audit.
