# Copilot Instructions for SiPAKSa iCentre

## Scope
This repository is the main SiPAKSa iCentre app. Apply these instructions to work in the root app unless the user explicitly asks to work in a subproject such as the Cloudflare Worker, the Musyrif app, or the separate SIPelta app.

## Core operating rules
- Verify before claiming success. Do not say a fix works, a build passes, a deploy succeeds, or a bug is resolved unless there is direct evidence from a command, runtime output, response headers, or a verified reproduction.
- Prefer root-cause investigation over quick patches. Reproduce the symptom, identify the cause, and fix only the relevant root cause.
- Do not assume CORS, auth, network access, or deploy status are okay without live evidence.
- Treat the project as a living system with historical regressions. Check CHANGELOG_FIXES.md before changing a bugged area and read only the matching entries.
- Keep edits focused, minimal, and easy to review. Avoid unrelated refactors while diagnosing the issue.

## Mandatory workflow for bug fixes
1. Read the symptom and identify the exact module or feature involved.
2. Search CHANGELOG_FIXES.md for a matching symptom or component and read the closest matching fix entry only.
3. Trace the data flow to the root cause before editing code.
4. Make the smallest safe fix.
5. Verify with the narrowest relevant command or runtime check.
6. If the issue is data or API related, confirm the effect with evidence from the endpoint, response body, or persisted result.
7. Add/update the changelog entry only after the fix is verified.

## Project conventions
- Root app: React 18 + TypeScript + Vite.
- Cloudflare Worker and D1 backend live under cloudflare-worker/ and are separate from the root app.
- The root app is not the same as the Musyrif app under laporan-koordinator-musyrif/ or the separate SIPelta app under sipelta/.
- Keep route ownership in src/App.tsx; UI belongs in src/pages/, shared UI in src/components/, auth and global state in src/contexts/, and domain access in src/services/ or src/integrations/.
- Do not use firebase deploy for the production frontend target; Cloudflare Pages is the deployment target unless the user explicitly asks otherwise.
- Preserve established RBAC rules and route guards when changing permissions or access.

## Safety rules
- Do not add new Firebase realtime listeners for data that is only read once; prefer one-time fetch patterns.
- Preserve backup, confirmation, audit trails, and RBAC behavior for destructive or sensitive operations.
- Do not expose or commit credentials, service-account exports, or fallback secret keys.
- Do not broaden the scope of a fix once the root cause is understood.

## Debugging expectations
- For API or CORS investigations, use direct live evidence: request URL, response headers, and status code.
- For frontend bugs, confirm the actual request being sent from the browser and whether the auth header/token is present.
- For deploy-related claims, confirm by checking the active deployed endpoint or the relevant build/deploy output, not by assumption.
- For build validation, use the narrowest relevant command, such as npm run build for the root app and the worker’s documented command for Cloudflare tasks.

## Communication style
- Report findings in a concise, evidence-based way.
- Distinguish clearly between validated facts and hypotheses.
- When there is no evidence yet, say what is still unverified instead of claiming success or failure.
- Prefer technical explanations grounded in the actual repo state, route config, API flow, and runtime output.

## Examples of expected behavior
- If a user reports CORS failure, do not assume the issue is fixed after a code change. Confirm the response headers on the live endpoint and the browser request that triggered the failure.
- If a user reports a save failure, validate the actual save request, payload, auth header, and server response before declaring the fix complete.
- If a bug appears to be a regression, check CHANGELOG_FIXES.md first and use the earlier fix as a reference, not as a reason to repeat the same mistake.

## Default non-goals
- Do not write broad test suites that do not exist in the repo.
- Do not claim full test coverage or a complete verification suite when only a targeted build or runtime check was performed.
- Do not add speculative warnings or extra safeguards when the root cause is already identified and a small fix is sufficient.
