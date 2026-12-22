# Monitoring

## Built-in signals

| Signal | Location | Use |
| --- | --- | --- |
| `x-request-id` | `src/proxy.ts:24-36` | Correlate a browser report, proxy log and server log entry. The value is accepted from the incoming header or generated as a UUID. |
| Structured JSON + Sentry logs | `src/lib/logging.ts`, `src/lib/sentry/config-helpers.ts` | `logInfo()`, `logWarn()` and `logError()` emit scrubbed newline-delimited JSON to stdout/stderr and forward sanitized `snake_case` attributes to Sentry Logs when a DSN is configured. Stack traces appear only outside production. |
| Authorization/API failures | `src/lib/api-auth.ts:66`, `:78` | Logged with scope `api.authorization` or `api`. |
| Sentry server request errors | `onRequestError` in `src/instrumentation.ts` | Captured with `captureRequestError()` and tagged with `request_id` when the incoming `x-request-id` header is present. |
| Sentry React root errors | `src/app/global-error.tsx` | Captures root App Router/layout rendering errors with `Sentry.captureException()` and renders a safe recovery view without exposing raw error details. |
| Sentry client errors and web vitals | `sentry.client.config.ts` + `src/instrumentation-client.ts` | Browser errors, router transitions and web vital spans from `browserTracingIntegration()`. Session Replay is intentionally disabled. |
| Payment events | `payment_events` table | Immutable audit trail written by `appendPaymentEvent()` in `src/lib/payments/payment-store.ts`. |
| Webhook log | `payment_webhook_events` table | Signature mode, key ID, body hash, processing status, attempts and results. |
| Reconciliation flags | `payment_reconciliation_flags` table | High/medium/low flags for mismatches, unmatched webhooks, stale pending payments, refund anomalies and provider failures. |
| Admin analytics | `/admin/analytics`, `src/lib/analytics/*` | Business metrics rendered with Recharts. |

## Sentry configuration

Sentry is initialized via `src/instrumentation.ts` (`register()` / `onRequestError`) and `src/instrumentation-client.ts` when `SENTRY_DSN` or `NEXT_PUBLIC_SENTRY_DSN` is set, and remains a no-op while both DSNs are unset.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | client + server fallback | Browser DSN. It is public by design and is added to the CSP `connect-src` origin at runtime in `src/proxy.ts`. |
| `SENTRY_DSN` | server + edge | Server/edge DSN; takes precedence over the public fallback. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | client | Environment tag for browser events; defaults to `NODE_ENV`. |
| `SENTRY_ENVIRONMENT` | server + edge | Environment tag for server events; defaults to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_RELEASE` / `SENTRY_RELEASE` | client / server + edge | Optional release identifier tying errors and logs to deployments. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | client | Browser performance sample rate; defaults to `1.0` in `development` and `0.1` in `production` when omitted. |
| `SENTRY_TRACES_SAMPLE_RATE` | server + edge | Server/edge performance sample rate; defaults to `1.0` in `development` and `0.1` in `production` when omitted. |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | build only | Enable `withSentryConfig()` and source map upload (`widenClientFileUpload: true`). Never expose the auth token to the browser or commit it to git. |

All three Sentry configs share `src/lib/sentry/config-helpers.ts`:
- `getSharedDataCollectionOptions()` disables `userInfo`, `cookies`, `httpBodies`, and `databaseQueryData`, restricts captured HTTP headers to `content-type`, `user-agent`, and `x-request-id`, and denies sensitive query parameters (`token`, `secret`, `reference`, `referenceId`, `externalId`, `msisdn`, `email`, `phone`, `momo`, etc.).
- `beforeSend`, `beforeSendSpan`, `beforeSendLog`, and `beforeBreadcrumb` recursively redact sensitive keys (`authorization`, `cookie`, `token`, `secret`, `password`, `api_key`, `api_user`, `subscription_key`, `payment`, `card`, `pin`, `otp`, `session`, `email`, `phone`, `msisdn`, `address`, `customer`, `signature`, etc.) and inline patterns (JWTs, Basic/Bearer tokens, emails, Ghanaian phone numbers, sensitive query strings).
- `scrubSentryLog()` drops `debug` and `trace` logs in production.

## Wiring an external log sink

`src/lib/logging.ts` continues to write newline-delimited JSON to container stdout/stderr while forwarding sanitized attributes to `Sentry.logger`. Point the platform log collector at container stdout, index `request_id`, `scope`, `code` and `status`, and join those fields to Sentry's `request_id` tag.

## Operational checks

- Alert on repeated `logError` entries with status 5xx, especially `api.authorization`, `payments.api`, `payments.webhook`, `DATABASE_UNAVAILABLE` and `TRANSITION_FAILED`.
- Alert on Sentry events tagged with `request_id` where the matching structured logs show a 5xx response.
- Alert on `payment_webhook_events` rows with `processing_status = 'rejected'` or repeated `unmatched-reference` results.
- Review open `payment_reconciliation_flags` daily; high-severity flags require same-day investigation.
- Track 429 responses from `rateLimit()` per scope (`store:read`, `store:write`, `payments:initialize`, `payments:mtn:callback`, and other API scopes).
- Run payment reconciliation (`/admin/payments` or `src/lib/payments/payment-reconciliation.ts`) on a schedule appropriate to order volume.

See [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) and [CI_CD.md](CI_CD.md).
