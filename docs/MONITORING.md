# Monitoring

## Built-in signals

| Signal | Location | Use |
| --- | --- | --- |
| `x-request-id` | `src/proxy.ts:8-12` | Correlate a browser report, proxy log and server log entry. The value is accepted from the incoming header or generated as a UUID. |
| Structured JSON logs | `src/lib/logging.ts` | `logError()` / `logInfo()` output `level`, `message`, `timestamp`, context and sanitized error details. Stack traces appear only outside production. |
| Authorization/API failures | `src/lib/api-auth.ts:66`, `:78` | Logged with scope `api.authorization` or `api`. |
| Sentry server request errors | `onRequestError` in `instrumentation.ts` | Captured with `captureRequestError()` and tagged with `request_id` when the incoming `x-request-id` header is present. |
| Sentry client errors and web vitals | `sentry.client.config.ts` + `src/instrumentation-client.ts` | Browser errors, router transitions and web vital spans from `browserTracingIntegration()`. |
| Payment events | `payment_events` table | Immutable audit trail written by `appendPaymentEvent()` in `src/lib/payments/payment-store.ts:431-459`. |
| Webhook log | `payment_webhook_events` table | Signature mode, key ID, body hash, processing status, attempts and results. |
| Reconciliation flags | `payment_reconciliation_flags` table | High/medium/low flags for mismatches, unmatched webhooks, stale pending payments, refund anomalies and provider failures. |
| Admin analytics | `/admin/analytics`, `src/lib/analytics/*` | Business metrics rendered with Recharts. |

## Sentry configuration

Sentry is a no-op while both `SENTRY_DSN` and `NEXT_PUBLIC_SENTRY_DSN` are unset. No events are sent and no source maps are uploaded unless the build-time credentials are also supplied.

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SENTRY_DSN` | client + server fallback | Browser DSN. It is public by design and is added to the CSP `connect-src` origin at build time. |
| `SENTRY_DSN` | server + edge | Server/edge DSN; takes precedence over the public fallback. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | client | Environment tag for browser events; defaults to `NODE_ENV`. |
| `SENTRY_ENVIRONMENT` | server + edge | Environment tag for server events; defaults to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | client | Browser performance sample rate, default `0.1`. Web vital spans require a non-zero rate. |
| `SENTRY_TRACES_SAMPLE_RATE` | server + edge | Server/edge performance sample rate, default `0.1`. |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | build only | Enable `withSentryConfig()` and source map upload. Never expose the auth token to the browser. |

`beforeSend`, `beforeSendTransaction` and `beforeBreadcrumb` in all three Sentry configs recursively scrub keys matching authorization, cookie, token, secret, password, API key, Paystack, payment, card, PIN, OTP and session, plus values resembling Paystack keys or bearer tokens. No additional PII collection options are enabled.

## Wiring an external log sink

`src/lib/logging.ts` writes newline-delimited JSON to stdout; it is deliberately not modified by this integration. Point the platform log collector at container stdout, index `request_id`, `scope`, `code` and `status`, and join those fields to Sentry's `request_id` tag. For client-side correlation, include the response `x-request-id` in user-reported error context; the browser SDK does not automatically read response headers.

## Operational checks

- Alert on repeated `logError` entries with status 5xx, especially `api.authorization`, `DATABASE_UNAVAILABLE` and `TRANSITION_FAILED`.
- Alert on Sentry events tagged with `request_id` where the matching structured logs show a 5xx response.
- Alert on `payment_webhook_events` rows with `processing_status = 'rejected'` or repeated `unmatched-reference` results.
- Review open `payment_reconciliation_flags` daily; high-severity flags require same-day investigation.
- Track 429 responses from `rateLimit()` per scope (`store:read`, `store:write`, `payments:initialize`, `payments:webhook`, and other API scopes).
- Run payment reconciliation (`/admin/payments` or `src/lib/payments/payment-reconciliation.ts`) on a schedule appropriate to order volume.

No Sentry DSN or auth token is configured in this repository. See [INCIDENT_RESPONSE.md](INCIDENT_RESPONSE.md) and [CI_CD.md](CI_CD.md).
