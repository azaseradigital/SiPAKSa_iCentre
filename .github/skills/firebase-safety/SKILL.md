---
name: firebase-safety
description: "Use when changing Firebase listeners, Firestore or Realtime Database reads and writes, authentication, RBAC, backups, destructive operations, or data migrations in SiPAKSa."
---

# Firebase Safety

Use this workflow for changes that can affect Firebase cost, permissions, or data integrity. Firebase remains a data and authentication service; production frontend deployment targets Cloudflare Pages, not Firebase Hosting.

## Before Editing

1. Identify whether the change belongs to the root Firebase React app. Do not mix it with `sipelta/`, `cloudflare-worker/`, or `laporan-koordinator-musyrif/`.
2. Search [CHANGELOG_FIXES.md](../../../CHANGELOG_FIXES.md) for the symptom, component, or data path before fixing a regression. Read only matching entries.
3. Inspect the nearest existing service, hook, route guard, and neighboring page before introducing a new access pattern.
4. For realtime data, confirm that the UI needs live updates. Prefer a one-time read, filtering, pagination, and the existing cache helpers when live updates are not required. Follow [FIREBASE_OPTIMIZATION_README.md](../../../FIREBASE_OPTIMIZATION_README.md).

## Permissions and Destructive Operations

- Preserve the existing `ProtectedRoute`, `AdminRoute`, `SuperAdminRoute`, and `AdaptiveLayout` boundaries.
- Check the role and operation permission at the UI boundary and the data-operation boundary where the existing code supports it. Use [SIPAKSA_ROLE_SYSTEM.md](../../../SIPAKSA_ROLE_SYSTEM.md) as the role reference.
- Before delete or bulk-write operations, preserve the established backup, confirmation, audit-log, and failure-handling flow described in [SECURITY_IMPLEMENTATION_GUIDE.md](../../../SECURITY_IMPLEMENTATION_GUIDE.md).
- Do not weaken Firebase rules, hide permission errors, or silently fall back to broader reads.
- Never add credentials, service-account content, or service-key fallbacks to source control.
- Do not run `firebase deploy` for the normal production workflow. Use the root Cloudflare Pages deployment command documented by the project scripts.

## Cloudflare Worker and D1

- Treat [cloudflare-worker/](../../../cloudflare-worker/) as a separate backend boundary, even when it synchronizes data from Firebase or Supabase.
- Test schema and data changes locally first with `cd cloudflare-worker` and the relevant `npm run db:migrate:local` or `npm run db:push:*:local` command.
- Use the documented remote migration commands only after local verification. Remote D1 commands require Wrangler authentication and explicit confirmation; follow [cloudflare-worker/DEPLOY.md](../../../cloudflare-worker/DEPLOY.md).
- After deployment, verify `/api/health` and the affected endpoint against the production Worker before changing the React `VITE_SIPAKSA_API_URL` value.
- Do not treat a successful Worker deploy as proof that remote data migration succeeded. Verify record totals, unique IDs, and deleted/archive counts in D1 as documented.

## Validation

- Run the narrowest relevant check first: `npm run lint` for lint-only changes or `npm run build` for TypeScript/build changes.
- For listener changes, inspect browser Network activity and confirm cleanup on unmount or filter changes.
- For permission changes, verify allowed and denied roles, including direct navigation to protected routes.
- For data migrations or destructive actions, verify backup creation, audit-log output, confirmation behavior, and the no-op or failure path before deployment.
- Report manual checks separately because the root project has no configured test runner.

Keep this skill focused on decision points and link to the project documentation for implementation details.
