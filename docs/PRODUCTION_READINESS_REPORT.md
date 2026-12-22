# Production readiness report

**Decision: NOT READY FOR PRODUCTION.** Application-level hardening and local verification are complete, but external release gates remain open. Do not deploy or switch `MTN_MOMO_ENVIRONMENT` to `production` until the conditions below are closed and evidence is recorded.

## Open blockers

1. **Restore drill not performed.** Supabase branch creation failed with `402 entitlement_required` because branching requires the Pro plan; Docker and local `psql` are unavailable, and `supabase db dump --remote` requires Docker/Podman. `supabase backups list` reports WALG enabled but PITR disabled with no usable timestamps. Recovery capability remains unproven.
2. **Live MTN MoMo merchant credentials not configured in local CI.** Sandbox and Ghana production transactions, real handset PIN approvals, and callback round-trips require provisioned `MTN_MOMO_*` credentials.
3. **External monitoring is not configured.** Sentry integration is present and verified as a no-op locally, but no DSN/auth token/alert routing is configured, so no live alerting exists.
4. **Opt-in DB integration CI not executed here.** Local credentials are unavailable; hosted CLI verification passed, but `npm run test:integration:ci` has not been run with secrets.
5. **Edge WAF is still recommended.** Application-level rate limiting is distributed in Postgres, but volumetric protection at the edge remains an independent layer.

## Verified implementation summary

| Area | Evidence | Status |
| --- | --- | --- |
| Next.js version and dependencies | `package.json` = `next 16.4.6`, `eslint-config-next 16.4.6`, `react 19.2.8`; `npm ci` and `npm run audit` pass with 0 vulnerabilities. | Fixed / verified |
| Security headers and CSP | `next.config.ts` non-CSP headers; `src/proxy.ts` generates a per-request nonce and sets CSP with no `'unsafe-inline'` in `script-src` or `style-src`; `src/app/layout.tsx` forces dynamic rendering. | Fixed / verified locally |
| Residual CSP allowance | `style-src-attr 'unsafe-inline'` remains for computed React/library inline styles; injected `<style>` elements still require the nonce. | Documented |
| Request correlation and error reporting | `src/proxy.ts`, `instrumentation.ts`, `sentry.*.config.ts`, `docs/MONITORING.md` | Fixed / verified locally |
| Structured JSON logging | `src/lib/logging.ts`, `src/lib/api-auth.ts` | Fixed |
| Distributed rate limiting | `src/lib/security/rate-limit.ts` uses Postgres RPC `consume_rate_limit` with fail-closed production behavior; migration `0018` applied and verified remotely. | Fixed / verified |
| Admin/API authorization | `src/proxy.ts`, `src/app/admin/layout.tsx`, `src/lib/api-auth.ts`, role route guards | Fixed |
| CSRF/origin hardening | `src/lib/security/origin.ts`, `src/proxy.ts`, unit tests; webhook signature route exempt | Fixed / verified |
| Store config PIN hardening | `src/app/api/store/route.ts`, static legacy form PIN cleared | Fixed |
| Redirect allowlist | `src/lib/auth/safe-redirect.ts`, callback/confirm/account integration, unit tests | Fixed / verified |
| Payment retry and status display | Raw `paymentMethod` in `CommerceOrder`, normalized display statuses, capped local polling backoff | Fixed / verified |
| Webhook, idempotency and settled transitions | `src/lib/payments/*`, unit tests | Fixed / verified |
| Coupon, campaign and pricing rules | `src/lib/commerce/*`, pure pricing math | Fixed / verified |
| Image upload validation | MIME allowlist plus magic-byte detection in `src/app/api/products/images/route.ts` | Fixed |
| Database hardening | `0017_phase06_hardening.sql` and `0018_distributed_rate_limit.sql` applied remotely; hardening objects and RPC ACL verified via CLI | Fixed / verified |
| Generated types | `npm run db:types` regenerated `src/lib/supabase/database.types.ts` | Fixed / verified |
| Shared order summary / cart config | Single shared Supabase subscription and interval; store config context drives cart fee/threshold; persisted store slices | Fixed |
| Unit tests | `npm test`: 70 pass, 0 fail | Verified |
| Production build | `npm run build`: pass, 28 static pages | Verified |
| Browser E2E | `npm run test:e2e`: 20 pass, 0 fail using local Google Chrome | Verified |
| Database integration suite | Locally skipped; hosted contract verified via CLI | Partial |
| Restore drill / MTN MoMo merchant onboarding / deploy | Not performed | Pending |

## Final local acceptance commands

```bash
npm ci
npm run audit
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Results after the final edits: `npm ci` installed 546 packages with 0 vulnerabilities; `audit`, `typecheck`, `lint`, unit tests (70/70), `build` and browser E2E (20/20) passed.

## Conditions to clear before reconsidering approval

- Execute and document a restore drill against a non-production target; verify row counts, auth and payments after restore. Requires Pro branching, Docker/Podman plus local Postgres tooling, or a supported hosted restore target.
- Run `npm run test:integration:ci` with required secrets and record four executed DB contracts with zero failures.
- Complete end-to-end MTN Mobile Money Collections testing in Sandbox (`MTN_MOMO_ENVIRONMENT=sandbox`) and authorized Ghana Production (`MTN_MOMO_ENVIRONMENT=production`, `MTN_MOMO_ALLOW_PRODUCTION=true`, `MTN_MOMO_CURRENCY=GHS`) with real callbacks and reconciliation verification.
- Configure Sentry DSNs, source-map credentials and alert routing.
- Add an edge WAF or load-balancer rate limit as an additional layer for volumetric abuse.

Once all blockers are closed and evidence is recorded in [ISSUE_REGISTER.md](ISSUE_REGISTER.md), this decision can be revisited for full approval.
