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
| `SUPABASE_DB_POOLER_HOST` | tooling | no | IPv4 pooler host used by `npm run db:push:remote` (defaults to `aws-1-eu-west-1.pooler.supabase.com`). Needed when `db.<ref>.supabase.co` resolves to IPv6 only. |
| `APP_OWNER_USER_ID` | server only | yes (admin console) | UUID of the single immutable owner. Must match `public.app_owner.owner_user_id`; a mismatch fails the admin console closed. Provision with `npm run owner:provision`. |
| `PAYSTACK_MODE` | server | yes | `test` (default) or `live`. |
| `PAYSTACK_SECRET_KEY` | server | yes | Must be `sk_test_` in test mode and `sk_live_` in live mode. |
| `PAYSTACK_PUBLIC_KEY` | server | yes | Must be `pk_test_` in test mode and `pk_live_` in live mode. |
| `PAYSTACK_WEBHOOK_SECRET` | server | yes | Current HMAC signing secret. |
| `PAYSTACK_CALLBACK_URL` | server | yes | Absolute HTTPS callback URL; localhost is allowed only in test mode. |
| `PAYSTACK_WEBHOOK_SECRET_PREVIOUS` | server | no | Previous signing secret during rotation. |
| `PAYSTACK_MOBILE_MONEY_ENABLED` | server | no | Set `true` only after the merchant account is enabled for Ghana Mobile Money. |
| `PAYSTACK_ALLOW_LIVE` | server | no | Live payments require both `PAYSTACK_MODE=live` and `PAYSTACK_ALLOW_LIVE=true`. |
| `RATE_LIMIT_TRUSTED_HEADER` | server | no | Single proxy-injected header to use for client IP (for example `cf-connecting-ip`). |
| `RATE_LIMIT_TRUST_PROXY` | server | no | Set `true` only when the proxy overwrites `x-forwarded-for`. |
| `NEXT_PUBLIC_SENTRY_DSN` | client + server fallback | no | Browser DSN. Leave empty to disable Sentry. The public DSN is added to CSP `connect-src`. |
| `SENTRY_DSN` | server + edge | no | Server/edge DSN; takes precedence over the public fallback. |
| `NEXT_PUBLIC_SENTRY_ENVIRONMENT` | client | no | Client environment tag; defaults to `NODE_ENV`. |
| `SENTRY_ENVIRONMENT` | server + edge | no | Server environment tag; defaults to `NODE_ENV`. |
| `NEXT_PUBLIC_SENTRY_RELEASE` | client | no | Optional client release identifier tying browser events to a build/deploy. |
| `SENTRY_RELEASE` | server + edge | no | Optional server/edge release identifier tying events and logs to a deploy. |
| `NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE` | client | no | Browser performance sample rate; defaults to `1.0` in `development` and `0.1` in `production`. |
| `SENTRY_TRACES_SAMPLE_RATE` | server + edge | no | Server/edge performance sample rate; defaults to `1.0` in `development` and `0.1` in `production`. |
| `SENTRY_ORG`, `SENTRY_PROJECT`, `SENTRY_AUTH_TOKEN` | build only | no | Enable source map upload via `withSentryConfig()`. The auth token must never reach the browser or git. |
| `BACKUP_FILE` | tooling | no | Default dump/verification path for `backup:dump` and `backup:verify`. |
| `BACKUP_DUMP_MODE` | tooling | no | `supabase` (default) or `pg_dump`. |
| `SUPABASE_ACCESS_TOKEN` | tooling | no | Supabase CLI access token for `--remote` dumps. |
| `SUPABASE_PROJECT_REF` | tooling | no | Remote project reference passed to `supabase db dump --remote=<ref>`. |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL` | CI/tooling | no | Alternative direct database credentials for opt-in integration tests. |

Required for the application itself: the two `NEXT_PUBLIC_SUPABASE_*` values, `SUPABASE_SERVICE_ROLE_KEY`, the four Paystack values marked yes above, and `PAYSTACK_CALLBACK_URL`. Sentry and backup variables are optional; all Sentry integrations are inert when both DSNs are unset. If neither rate-limit trust variable is set, requests are grouped by a hash of the `Authorization` token, or by a shared anonymous bucket. Do not trust raw client-supplied forwarding headers.

## Local development

```bash
npm install
cp .env.example .env.local
# fill in Supabase and Paystack test values
npm run dev
```

Database scripts are defined in `package.json`: `db:start`, `db:stop`, `db:reset`, `db:push`, `db:push:remote`, `db:link`, `db:types`, `db:verify`, `db:verify-auth`, `owner:list`, `owner:provision` and `db:migrate-phase05`. Local Supabase startup requires Docker; Docker was unavailable in this environment, so no local database integration or restore was executed here.

## Single owner (admin) provisioning

Admin routes are guarded by `requireOwner`, which requires a configured owner in both `APP_OWNER_USER_ID` and `public.app_owner`, an active profile, an `admin`/`super_admin` role, and AAL2 (MFA) verification. Because migration `0020_admin_owner_hardening` makes these checks fail closed, provision the owner before relying on `/admin`.

```bash
npm run owner:list                                     # auth users, roles, current app_owner
npm run owner:provision -- --email owner@example.com    # preview (no writes)
npm run owner:provision -- --email owner@example.com --apply
```

The admin normally signs up first at `/login` (Create Account). `--create --password '<strong-pw>'` can create a confirmed account when bootstrapping. After provisioning, set `APP_OWNER_USER_ID` (see the printed UUID) locally and in the hosting provider, then enroll TOTP at `/admin/login` — the console requires AAL2.

## Network configuration

`next.config.ts` allows image sources from `images.unsplash.com` and `images.pexels.com`, Supabase `https://*.supabase.co` / `wss://*.supabase.co` connections, and `https://checkout.paystack.com` frames. Update the CSP in `next.config.ts` if additional origins are introduced.

Register the Paystack webhook URL and the `PAYSTACK_CALLBACK_URL` with Paystack. Configure Supabase Auth callback URLs to include `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/confirm`, `https://<production-domain>/auth/callback` and `https://<production-domain>/auth/confirm`.

See [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md) and [DEPLOYMENT.md](DEPLOYMENT.md).
