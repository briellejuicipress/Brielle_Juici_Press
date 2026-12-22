# Environment setup

## Configuration source

Copy `.env.example` to `.env.local` and fill in real values. `.env.local` must not be committed. `NEXT_PUBLIC_*` values are inlined at build time, so set them before `npm run build` in every deployment environment.

## Variables

| Variable | Scope | Required | Purpose / behavior |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | yes | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | yes | Supabase anonymous key. |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | yes | Admin client; never expose to the browser. |
| `SUPABASE_DB_URL` | server/build tooling | no | Preferred database connection string for migrations and live verification without Docker. |
| `SUPABASE_DB_PASSWORD` | tooling | no | Database password for linked-project operations. |
| `SUPABASE_PROJECT_REF` | tooling | no | Project reference for scripts. |
| `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_NAME`, `SUPABASE_DB_USER` | tooling | no | Direct database connection parts when a URL is not supplied. |
| `SUPABASE_DB_POOLER_HOST` | tooling | no | IPv4 pooler host used by `npm run db:push:remote` (defaults to `aws-1-eu-west-1.pooler.supabase.com`). |
| `APP_OWNER_USER_ID` | server only | yes (admin console) | UUID of the single immutable owner. Must match `public.app_owner.owner_user_id`; provisioned with `npm run owner:provision`. |
| `MTN_MOMO_ENVIRONMENT` | server only | yes | `sandbox` (default) or `production`. |
| `MTN_MOMO_BASE_URL` | server only | yes (production) | Official MTN MoMo API base URL (defaults to `https://sandbox.momodeveloper.mtn.com` in `sandbox`; must be HTTPS non-sandbox in `production`). |
| `MTN_MOMO_TARGET_ENVIRONMENT` | server only | yes | `sandbox` in sandbox mode, or approved merchant target (e.g. `mtnghana`) in production. |
| `MTN_MOMO_COLLECTION_SUBSCRIPTION_KEY` | server only | yes | MTN MoMo Collections primary/secondary `Ocp-Apim-Subscription-Key`. |
| `MTN_MOMO_API_USER` | server only | yes | Provisioned MTN Collections API User UUID. |
| `MTN_MOMO_API_KEY` | server only | yes | Provisioned MTN Collections API Key secret. |
| `MTN_MOMO_CURRENCY` | server only | yes | `EUR` (default in MTN developer sandbox) or `GHS` (required in Ghana production). |
| `MTN_MOMO_CALLBACK_URL` | server only | no | Optional HTTPS callback URL (`https://<domain>/api/payments/mtn/callback`) matching the provisioned MTN `providerCallbackHost`. |
| `MTN_MOMO_TIMEOUT_MS` | server only | no | HTTP request timeout in ms (default `15000`). |
| `MTN_MOMO_MAX_POLL_SECONDS` | server only | no | Threshold before pending attempts flag for reconciliation (default `180`). |
| `MTN_MOMO_ALLOW_PRODUCTION` | server only | no | Ghana live payments require both `MTN_MOMO_ENVIRONMENT=production` and `MTN_MOMO_ALLOW_PRODUCTION=true`. |
| `RATE_LIMIT_TRUSTED_HEADER` | server | no | Single proxy-injected header to use for client IP (for example `cf-connecting-ip`). |
| `RATE_LIMIT_TRUST_PROXY` | server | no | Set `true` only when the proxy overwrites `x-forwarded-for`. |
| `NEXT_PUBLIC_SENTRY_DSN` | client + server fallback | no | Browser DSN. Leave empty to disable Sentry. |
| `SENTRY_DSN` | server + edge | no | Server/edge DSN; takes precedence over the public fallback. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT`, `SENTRY_ENVIRONMENT` | client / server | no | Environment tags; default to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_RELEASE`, `SENTRY_RELEASE` | client / server | no | Optional release identifier. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE`, `SENTRY_TRACES_SAMPLE_RATE` | client / server | no | Trace sample rates (`1.0` dev, `0.1` prod). |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | build only | no | Enable source map upload via `withSentryConfig()`. |
| `BACKUP_FILE`, `BACKUP_DUMP_MODE`, `SUPABASE_ACCESS_TOKEN` | tooling | no | Backup script settings. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` | CI/tooling | no | Direct database credentials for opt-in integration tests. |

Required for online MTN MoMo payments: the two `NEXT_PUBLIC_SUPABASE_*` values, `SUPABASE_SERVICE_ROLE_KEY`, `MTN_MOMO_COLLECTION_SUBSCRIPTION_KEY`, `MTN_MOMO_API_USER`, and `MTN_MOMO_API_KEY`. Cash on Delivery (`cod`) and catalog/storefront browsing operate cleanly even when MTN MoMo credentials are unconfigured. Never expose any `MTN_MOMO_*` credential or `SUPABASE_SERVICE_ROLE_KEY` to browser code.

## Local development

```bash
npm install
cp .env.example .env.local
# fill in Supabase and MTN MoMo sandbox values
npm run dev
```

## Single owner (admin) provisioning

Admin routes are guarded by `requireOwner`, requiring `APP_OWNER_USER_ID`, `public.app_owner`, an active admin/super_admin role, and AAL2 MFA verification.

```bash
npm run owner:list
npm run owner:provision -- --email owner@example.com
npm run owner:provision -- --email owner@example.com --apply
```

## Network configuration

`src/lib/security/csp.ts` permits images from `self` and configured assets (`images.unsplash.com`, `images.pexels.com`), Supabase `https://*.supabase.co` / `wss://*.supabase.co` connections, and sets `frame-src 'none'`. Server outbound requests connect to `${MTN_MOMO_BASE_URL}` solely from Next.js server routes/services.

Register `https://<production-domain>/api/payments/mtn/callback` when provisioning your MTN MoMo API User `providerCallbackHost`. Configure Supabase Auth callback URLs for `/auth/callback` and `/auth/confirm`.

See [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) and [DEPLOYMENT.md](DEPLOYMENT.md).
