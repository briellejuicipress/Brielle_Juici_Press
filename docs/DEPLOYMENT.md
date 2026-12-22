# Deployment

## Prerequisites

- A Supabase project with migrations `0001`-`0016` applied (see [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md)).
- Environment variables configured as described in [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md).
- MTN MoMo Collections API User / API Key / Subscription Key and callback URL (`https://<domain>/api/payments/mtn/callback`) registered for the deployed domain.
- Supabase Auth redirect URLs registered for the deployed domain.
- A platform that runs Next.js 16 App Router and supports the configured security headers.

## Release steps

1. Verify the target branch and commit; confirm installed `next` is 16.4.6 (`package.json:55`).
2. Apply database migrations in order and regenerate types (`npm run db:types`).
3. Set all environment variables in the deployment environment. `NEXT_PUBLIC_*` values must be present **before** the build; service-role and MTN MoMo credentials must remain server-only.
4. Run `npm test`, `npm run lint` and `npm run build` in CI.
5. Deploy the build and confirm `/`, `/menu`, `/catalog` and `/account` respond.
6. Confirm an admin can access `/admin/dashboard` and that an unauthenticated user is redirected.
7. Register/verify the MTN MoMo callback endpoint (`/api/payments/mtn/callback`) against your `providerCallbackHost` and complete a sandbox transaction end to end. Keep `MTN_MOMO_ENVIRONMENT=sandbox` until this succeeds.
8. Only after explicit authorization and MTN Ghana merchant onboarding, set `MTN_MOMO_ENVIRONMENT=production`, `MTN_MOMO_ALLOW_PRODUCTION=true`, `MTN_MOMO_TARGET_ENVIRONMENT=mtnghana`, `MTN_MOMO_CURRENCY=GHS`, and production credentials, then verify a controlled live transaction.
9. Configure proxy IP trust (`RATE_LIMIT_TRUSTED_HEADER` or `RATE_LIMIT_TRUST_PROXY`) only if the platform's edge overwrites client-supplied forwarding headers; otherwise rely on token/anonymous buckets and edge WAF limits.
10. Monitor request IDs, structured logs, webhook events and reconciliation flags (see [MONITORING.md](MONITORING.md)).

## Runtime commands

```bash
npm run build
npm run start
```

`npm run dev` is for local development only.

## Rollback

Use the platform's previous immutable deployment for application rollback. Database rollback requires the restore procedure in [BACKUP_AND_RECOVERY.md](BACKUP_AND_RECOVERY.md); never reverse migrations blindly on a live database. Any payment-related rollback must be followed by provider verification and reconciliation.

No live MTN MoMo production transaction or deployment was performed in this environment, and the restore drill is pending. See [PRODUCTION_READINESS_REPORT.md](PRODUCTION_READINESS_REPORT.md).
