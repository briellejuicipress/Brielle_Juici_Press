# Security

## Transport and browser controls

`next.config.ts:17-32` applies the following non-CSP headers to all paths:

- `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-origin`.
- `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`.
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self)`.

CSP is built by `src/lib/security/csp.ts` from 32 random bytes generated per request in `src/proxy.ts` and applied there as both the response header and the request `Content-Security-Policy` / `x-nonce` headers consumed by Next.js. `src/app/layout.tsx` forces dynamic rendering so Next.js can nonce its bootstrap and framework scripts on every response. The proxy matcher covers HTML and RSC requests and excludes static assets and API responses, which do not need a document CSP.

Production header (nonce is regenerated per request):

`default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; script-src 'self' 'nonce-<nonce>' 'strict-dynamic'; style-src 'self' 'nonce-<nonce>'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob: https://images.unsplash.com https://images.pexels.com; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co[ plus configured Sentry ingest origin]; frame-src https://checkout.paystack.com; upgrade-insecure-requests`

`'unsafe-eval'` is appended to `script-src` only when `NODE_ENV=development`, as required by React debugging; production builds omit it. Neither `script-src` nor `style-src` contains `'unsafe-inline'`. The Sentry origin is derived from `NEXT_PUBLIC_SENTRY_DSN` / `SENTRY_DSN` in `src/proxy.ts:8-21`; no DSN is hardcoded. Supabase websockets and the Paystack checkout frame are preserved. Top-level Paystack redirects use `window.location.assign()` and are not blocked by `form-action`.

## Residual gaps

- `style-src-attr 'unsafe-inline'` is retained narrowly: React `style` props and client libraries (Radix UI, Recharts, motion components) set inline `style` attributes that cannot carry a nonce and whose values are computed per render, so a hash allowlist is not stable. Injected `<style>` elements and stylesheets still require the nonce because `style-src` itself has no `'unsafe-inline'`.
- `'unsafe-eval'` is present only in development `script-src`; it is not present in production.
- Distributed rate limiting is enforced in Postgres, but an edge WAF is still recommended as an additional layer; see the rate-limiting section below.
- Sentry scrubbing is best-effort recursive filtering; unusual custom event fields should be reviewed before enabling wide rollout. `NEXT_PUBLIC_SENTRY_DSN` is intentionally public and must not contain a secret.
- Source map upload is only enabled when `SENTRY_ORG`, `SENTRY_PROJECT` and `SENTRY_AUTH_TOKEN` are all present; the auth token must remain build-only.
- No live Paystack transaction or production deployment was verified. Restore drill was blocked by plan entitlement (`402`) and missing Docker/local Postgres tooling.

## Request correlation and logging

`src/proxy.ts:42-54` reads or generates `x-request-id` and echoes it on responses. `src/lib/logging.ts` emits structured JSON with level, message, timestamp and sanitized error fields; stack traces are included only outside production (`src/lib/logging.ts:24-47`). `src/lib/api-auth.ts:66` and `:78` use `logError()` for authorization and API failures.

## Authorization

- Admin routes are protected by `src/proxy.ts`, `src/app/admin/layout.tsx` and `requireAdminRoute()`; API access uses `authorizeApi()`.
- `src/proxy.ts:59-71` rejects unsafe non-GET API requests with a cross-origin `Origin` header.
- Store config reads (`GET /api/store?key=bjp%3Aconfig`) remove `pin` and `pin_hash` (`src/app/api/store/route.ts:62-63`). Config writes require `settings.manage` (`:27`, `:103-127`).
- Client-side PIN gates were removed from `/admin/fulfil` and `/order`; server-side route protection is authoritative.
- Supabase RLS remains the database-level boundary; the service role is server-only.

## Rate limiting

`src/lib/security/rate-limit.ts` is async and keyed by scope plus `clientIdentifier()`. The identity logic is unchanged in `src/lib/security/client-identity.ts`:

- uses a client IP only from `RATE_LIMIT_TRUSTED_HEADER` (single proxy-injected header) or `RATE_LIMIT_TRUST_PROXY=true` (first `x-forwarded-for` / `x-real-ip` value);
- otherwise hashes the `Authorization` token with SHA-256 (truncated) or uses an `anonymous` bucket;
- sanitizes and truncates trusted IP strings to 200 characters.

`supabase/migrations/0018_distributed_rate_limit.sql` adds `public.rate_limit_counters`, a `security definer` function `public.consume_rate_limit(p_key text, p_limit integer, p_window_ms integer)` with `search_path = ''`, and fixed-window upserts. The RPC atomically increments the counter, resets expired windows, and returns `allowed`, `limit`, `remaining`, `retryAfter` and `resetAt`. `EXECUTE` is granted only to `service_role`; direct table and function privileges are revoked from `public`, `anon` and `authenticated`. Rate-limited responses include `Retry-After` and `x-rate-limit-limit`, `x-rate-limit-remaining`, `x-rate-limit-reset` (plus `x-ratelimit-*` aliases).

Production uses the RPC only. RPC errors, missing `SUPABASE_SERVICE_ROLE_KEY`, or missing Supabase configuration fail closed with HTTP 503 and no request processing. A process-local in-memory fallback is used only when Supabase is not configured and `NODE_ENV` is not `production`; it is for local development only and never coordinates across instances. Production deployments must provide Supabase configuration and apply migration 0018 before relying on the limits.

Residual risk: application-level limits still run after traffic reaches the app. An edge WAF or load-balancer rate limit remains recommended as an additional, independent layer for volumetric abuse and region-local protection.

## Payment security

- Client-supplied money fields (`amount`, `amountPesewas`, `total`, `currency`, statuses, paid timestamps, `fees`) are rejected by `rejectClientSuppliedMoneyFields()` (`src/lib/payments/payment-validation.ts:130-147`).
- Totals are derived from database orders and converted to integer pesewas; Paystack amounts are in pesewas.
- Webhook signatures are verified with HMAC-SHA512 using current and optional previous webhook secrets, with a 300-second timestamp tolerance (`src/lib/payments/webhook-signature.ts`).
- Settlement depends on verified provider data and a guarded database transition; mismatches create reconciliation flags instead of marking orders paid.
- Test mode is the default. Live mode requires `PAYSTACK_MODE=live` and `PAYSTACK_ALLOW_LIVE=true` plus matching key prefixes (`src/lib/payments/paystack.ts:33-79`).

## Outstanding verification

Playwright verification passed locally for all 20 tests using the local Google Chrome executable. Supabase CLI verification confirmed migrations `0001`–`0018`, Phase 06 hardening objects and the distributed rate-limit RPC. No live Paystack transaction, production deployment or restore drill was performed in this environment. See [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md) and [ISSUE_REGISTER.md](ISSUE_REGISTER.md).
