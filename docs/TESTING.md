# Testing

## Verified suites

| Suite | Command | Result |
| --- | --- | --- |
| Unit | `npm test` | 70 pass, 0 fail. |
| Type check | `npm run typecheck` | Pass. |
| Lint | `npm run lint` | Pass. |
| Production build | `npm run build` | Pass; 28 static pages generated. |
| Dependency audit | `npm run audit` | 0 vulnerabilities. |
| Browser (Playwright) | `npm run test:e2e` | 20 pass, 0 fail locally (3.6m). Browser executable: local Google Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe` (`Google Chrome 158.0.8127.37`), with local Microsoft Edge and `C:\Users\USER\AppData\Local\ms-playwright\chromium_headless_shell-1255\chrome-headless-shell-win64\chrome-headless-shell.exe` available as fallbacks. |
| Database contracts | `npm run test:integration` | Skipped locally because `RUN_DB_INTEGRATION` is unset and direct DB credentials are unavailable. Equivalent required function/schema contract was verified on the linked hosted project with the Supabase CLI. |

Unit coverage includes analytics contracts and date handling, pesewas conversion, phone/reference helpers, payment state transitions, provider/webhook verification, payment display aliases, raw payment-method resolution, client money-field rejection, coupon rules, rate-limit identity and distributed decision logic, safe redirect paths, mutation-origin checks, nonce-based CSP construction, role permissions and pure pricing math.

The Playwright suite covers public routes, account/admin guards, cart/checkout, payment confirmation and API contracts without performing a live payment. The DB contracts check required tables, RLS enablement, required functions and active admin data; they never write data and never call payment providers.

## CI commands

`npm run ci` runs `audit`, `typecheck`, `lint`, unit tests and `build`. `npm run audit` is `npm audit --omit=dev`. `npm run test:coverage` runs the unit suite with Node's test coverage reporter.

`npm run test:integration:ci` is the enforced CI wrapper for opt-in database contracts. It refuses to run without `SUPABASE_DB_URL` or `DB_HOST`, `DB_NAME`, `DB_USER` and `DB_PASSWORD`, forces `RUN_DB_INTEGRATION=1`, parses the TAP summary and fails unless at least four tests ran with no failures. A skipped suite therefore cannot be reported as a pass.

## Verification scripts

The following scripts exist in `package.json` and read `.env.local` through `node --env-file`:

| Command | Purpose |
| --- | --- |
| `npm run db:verify` | Anon RLS checks and service-role seed counts. |
| `npm run db:verify-auth` | Sign-up trigger, customer RLS, order guards and admin promotion. |
| `npm run security:verify` | Phase 02 authorization and route protection checks. |
| `npm run security:verify-live` | Live role-session and ownership tests against a running server. |
| `npm run commerce:verify` | Phase 03 persistence, API and pricing checks. |
| `npm run phase05:verify-live` | Phase 05 live verification against a running server. |
| `npm run backup:dump` | Create a logical Supabase CLI or `pg_dump` backup. |
| `npm run backup:verify` | Verify a dump is non-empty and contains expected schema markers. |

`db:verify-auth` expects 22/22 checks, 12 legacy orders and 27 legacy order items. Those live verification scripts are opt-in and require real credentials.

## Limitations

- Browser-only E2E tests were verified locally with 20/20 passing tests using local Chrome; no deployment or live payment was involved.
- Docker and local `psql` were unavailable. Supabase branch creation failed with `402 entitlement_required` because branching requires Pro or above, and `supabase db dump --remote` also requires Docker/Podman; no restore drill was executed.
- No live MTN Mobile Money production transaction was verified here (MTN developer sandbox and RequestToPay/status/callback/state-machine paths were tested against strict deterministic unit mocks).
- No production deployment was performed.

See [CI_CD.md](CI_CD.md), [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md) and [ISSUE_REGISTER.md](ISSUE_REGISTER.md).
