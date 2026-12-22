# Issue register

Status values: **fixed** (code changed), **verified** (evidence obtained in this environment), **pending** (required work not completed here).

| ID | Finding | Severity | Evidence | Status | Residual risk |
| --- | --- | --- | --- | --- | --- |
| ISSUE-01 | Requested Next.js 16.3.5 had advisories including GHSA-vcvr-r3jv-pc5j. | Critical | `package.json` = 16.4.6; `npm audit` 0 vulnerabilities | Fixed / verified | Deviation must remain documented; re-run audit on upgrades. |
| ISSUE-02 | Missing security headers / CSP. | High | `next.config.ts`, `src/proxy.ts` | Fixed / verified locally | Nonce-based CSP has no `'unsafe-inline'` in `script-src` or `style-src`. |
| ISSUE-03 | No request correlation header. | Medium | `src/proxy.ts` | Fixed / verified | External log collectors must capture `x-request-id`. |
| ISSUE-04 | Unstructured or leaking error logs. | Medium | `src/lib/logging.ts`, `src/lib/api-auth.ts` | Fixed | No configured external sink until Sentry DSN is supplied. |
| ISSUE-05 | Rate limiting trusted client-supplied proxy headers. | High | `src/lib/security/client-identity.ts`, `tests/security-integrity.test.ts` | Fixed / verified | Misconfigured trust still possible. |
| ISSUE-06 | In-process `Map` rate limiting does not coordinate across instances. | High | `src/lib/security/rate-limit.ts`, `supabase/migrations/0018_distributed_rate_limit.sql` | Fixed / verified | Postgres RPC now coordinates all instances; edge WAF still recommended. |
| ISSUE-07 | `bjp:config` GET could expose PIN fields. | High | `src/app/api/store/route.ts` | Fixed | Static legacy PIN artifact also cleared (ISSUE-32). |
| ISSUE-08 | Client-side PIN gates were not authoritative. | High | `src/app/admin/fulfil/page.tsx`, `src/app/order/page.tsx` | Fixed | `/order` is public; admin routes use server guards. |
| ISSUE-09 | Unmatched callback notifications could claim the normal event key. | High | `src/lib/payments/process-mtn-callback.ts` | Fixed / verified | Unmatched payloads stay isolated under `unmatched:<hash>`. |
| ISSUE-10 | No reconciliation flag for unmatched or stale MTN MoMo transactions. | High | `src/lib/payments/payment-reconciliation.ts` | Fixed | Flag review requires an explicit audit reason. |
| ISSUE-11 | Payment initialization idempotency was not keyed from metadata. | High | `src/lib/payments/initialize-payment.ts` | Fixed | Conflicts return 409. |
| ISSUE-12 | Duplicate settled verification transitions. | Medium | `src/lib/payments/verify-payment.ts` | Fixed / verified | None known beyond upstream state consistency. |
| ISSUE-13 | Coupon validation missed eligibility, usage, campaign window and minimum-order rules. | High | `src/lib/commerce/coupon-rules.ts` | Fixed / verified | Database counts must stay accurate. |
| ISSUE-14 | Discounts were not capped by coupon/campaign maxima. | Medium | `src/lib/commerce/pricing.ts` | Fixed / verified | Percentage campaign input cap added in `schemas.ts`. |
| ISSUE-15 | Restore drill not performed. | Critical | `docs/BACKUP_AND_RECOVERY.md`; branch creation failed with `402 entitlement_required`, no Docker/`psql` locally | Pending | Recovery capability unproven; blocks go-live. |
| ISSUE-16 | CSP uses `'unsafe-inline'` for scripts and styles. | Medium | `src/proxy.ts`, `src/app/layout.tsx` | Fixed / verified locally | Only `style-src-attr 'unsafe-inline'` remains for computed inline styles. |
| ISSUE-17 | No external error/uptime monitoring configured. | Medium | `instrumentation.ts`, `sentry.*.config.ts`, `docs/MONITORING.md` | Fixed / verified locally | DSN/auth token not configured; no live alerts yet. |
| ISSUE-18 | Live MTN MoMo merchant onboarding and sandbox/production API execution pending merchant credentials. | Critical | `docs/PAYMENT_INTEGRATION.md`, `docs/TESTING.md` | Pending | Sandbox and Ghana production keys required for live RequestToPay testing. |
| ISSUE-19 | Playwright browser verification incomplete. | High | `npm run test:e2e`: 20 pass, 0 fail using local Chrome | Fixed / verified | Browser executable now discovered from local Chrome/Edge with override support. |
| ISSUE-20 | Opt-in DB integration tests pending. | High | `npm run test:integration` skipped; hosted CLI contract verification passed | Verified via CLI / pending CI | Direct credentials and CI secrets not configured here. |
| ISSUE-21 | Hosted migrations and verification scripts not confirmed. | High | Supabase CLI verification of `0001`–`0017` | Fixed / verified | Restore still pending. |
| ISSUE-22 | Confirmation/retry pages used display labels instead of raw payment method and treated legacy `paid` as pending. | High | `src/lib/commerce/orders.ts`, `src/app/checkout/confirmation/[orderId]/page.tsx`, `tests/payment-view.test.ts` | Fixed / verified | Payment polling now uses capped backoff and local status checks. |
| ISSUE-23 | Auth redirect allowlist accepted encoded slash/backslash and parent segments. | Medium | `src/lib/auth/safe-redirect.ts`, `tests/safe-redirect.test.ts` | Fixed / verified | Callback, confirm and account sign-in now share the helper. |
| ISSUE-24 | Role DELETE API allowed non-super-admins to revoke `super_admin`. | Medium | `src/app/api/admin/users/[id]/role/route.ts` | Fixed | Still requires operational review of admin role assignments. |
| ISSUE-25 | Percentage campaign discounts could exceed 100. | Medium | `src/lib/commerce/schemas.ts` | Fixed / verified | Fixed discounts remain capped at 100000. |
| ISSUE-26 | Product image upload trusted declared MIME type only. | Low | `src/app/api/products/images/route.ts` | Fixed | Size and SHA-256 dedupe remain enforced. |
| ISSUE-27 | CSRF/origin check was skipped when `Origin` was absent. | Medium | `src/lib/security/origin.ts`, `src/proxy.ts`, `tests/request-origin.test.ts` | Fixed / verified | `/api/payments/mtn/callback` exempt as external callback trigger verified server-to-server against MTN API. |
| ISSUE-28 | Seed double-ran `0005`; migration script could blindly reapply a migration. | Medium | `supabase/seed.sql`, `scripts/apply-migration.mjs` | Fixed | Direct script path still needs DB credentials to exercise reapply guard. |
| ISSUE-29 | DB write/audit hardening gaps. | High | `supabase/migrations/0017_phase06_hardening.sql` applied remotely | Fixed / verified via CLI | Helper functions required by RLS remain callable; legacy cancellations without sale movements are not restocked. |
| ISSUE-30 | `Command` UI primitive used the wrong Radix package. | Low | `src/components/ui/command.tsx` | Fixed | Component is currently unused. |
| ISSUE-31 | Duplicate order-summary pollers and hardcoded cart thresholds. | Medium | `src/hooks/use-customer-order-summary.ts`, `src/lib/commerce/store-config-context.tsx`, `src/hooks/store.ts` | Fixed | Store config fetch adds one public request per provider mount. |
| ISSUE-32 | Static legacy order form contained a hardcoded staff PIN. | Medium | `brielle-juici-press-order-form.html` | Fixed | Static artifact is not served by Next.js; remove from repo in a future cleanup if desired. |

## Verified evidence

Final local acceptance after `npm ci`: `npm run audit` (0 vulnerabilities), `npm run typecheck` (pass), `npm run lint` (pass), `npm test` (70 pass, 0 fail), `npm run build` (pass). `npm run test:e2e` produced 20 passes and 0 failures using local Google Chrome. Hosted Supabase CLI verification confirmed migrations `0001`–`0018`, Phase 06 hardening objects and the distributed rate-limit RPC.

These results do not substitute for a restore drill, opt-in DB integration CI or live payment verification.

See [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md).
