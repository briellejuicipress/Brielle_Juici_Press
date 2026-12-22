# CI/CD

## Workflow

`.github/workflows/verify.yml` runs on every pull request and on pushes to `main` or `master`. It uses `actions/checkout@v4`, `actions/setup-node@v4` with Node 24 and npm cache, and `permissions: contents: read`.

The always-running `verify` job executes, in order:

1. `npm ci`
2. `npm run audit` (`npm audit --omit=dev`)
3. `npm run typecheck`
4. `npm run lint`
5. `npm test` (63 tests pass locally)
6. `npm run build`
7. `npx playwright install --with-deps chromium`
8. `npm run test:e2e` (13 HTTP-level tests pass locally; 7 browser-only tests blocked by a failed Chromium download)

Any failure fails the workflow. CI uses placeholder Supabase and MTN MoMo sandbox values; no live payment or deployment occurs.

## Opt-in database integration job

The `integration` job only runs when the repository variable `RUN_DB_INTEGRATION` is exactly `true`. It fails fast if `SUPABASE_DB_URL` is absent and any of `DB_HOST`, `DB_NAME`, `DB_USER` or `DB_PASSWORD` is missing. It then runs `npm run test:integration:ci`, which forces `RUN_DB_INTEGRATION=1`, parses the TAP summary and requires at least four executed database contract tests with no failures. A skipped suite cannot be reported as a pass.

Required repository variable:

| Name | Value |
| --- | --- |
| `RUN_DB_INTEGRATION` | `true` to enable the integration job; unset or any other value disables it. |

Required secrets when the variable is enabled:

| Name | Purpose |
| --- | --- |
| `SUPABASE_DB_URL` | Preferred direct database connection string. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Alternative connection parts when `SUPABASE_DB_URL` is unavailable. `DB_PORT` defaults to 5432. |
| `DB_SSL` | Set to `1` when the direct connection requires SSL. |

Secret values are never printed. Prefer a read-only role for the contract tests.

## Deployment

Deployment is intentionally outside this workflow. Before release, confirm the branch and commit, apply migrations, set environment variables from [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md), and complete the release steps in [DEPLOYMENT.md](DEPLOYMENT.md). `MTN_MOMO_ENVIRONMENT` stays `sandbox` until authorized MTN Ghana production onboarding; this workflow never switches payments to production or deploys.

## Backup and monitoring

Backups are operator-run via `npm run backup:dump` and `npm run backup:verify`; see [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md). Sentry is disabled unless a DSN is configured; see [MONITORING.md](MONITORING.md) for the build-time and runtime variables and request-id correlation.

See [TESTING.md](TESTING.md) and [SECURITY.md](SECURITY.md).
