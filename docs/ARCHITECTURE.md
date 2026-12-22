# Architecture

## Overview

BRIELLE JUICI PRESS is a Next.js App Router application (28 UI routes) written in TypeScript 5 with React 19.2.8. Styling uses Tailwind CSS v4 with shadcn/ui primitives; client state uses Zustand 5; charts use Recharts. Supabase provides authentication, PostgreSQL persistence, Row Level Security (RLS) and storage. Direct MTN Mobile Money Collections handles Mobile Money RequestToPay checkout alongside Cash on Delivery.

Installed Next.js version is **16.4.6**. The requested version was 16.3.5, but `npm audit` on 16.3.5 reported one critical and multiple high/moderate advisories, including GHSA-vcvr-r3jv-pc5j (remote code execution in `next/og` `ImageResponse`, range `>=16.2.0 <16.3.6`) with `fixAvailable` 16.4.6. The 16.4.6 audit reports 0 vulnerabilities. The upgrade is a justified security deviation.

## Request flow

```text
Browser / MTN MoMo Callbacks
      |
      v
src/proxy.ts ------------------ session refresh, admin permission checks,
      |                          request ID, non-GET origin checks
      v
App Router pages / API routes
      |
      +--> src/lib/auth/*       server-side identity, roles, permissions
      +--> src/lib/commerce/*   catalog, pricing, coupons, campaigns, config
      +--> src/lib/payments/*   Direct MTN MoMo Collections RequestToPay/verify/callback/reconcile
      +--> src/lib/supabase/*   browser, server, middleware and admin clients
      v
Supabase PostgreSQL (RLS enabled)
```

- `src/app/page.tsx` and the other route `page.tsx` files are the UI surface. Admin pages call `requireAdminRoute()` in their server components; `src/app/admin/layout.tsx` performs an additional staff-role guard.
- `src/app/api/**/route.ts` are API handlers. They use `authorizeApi()` from `src/lib/api-auth.ts` for authenticated access and `rateLimit()` from `src/lib/security/rate-limit.ts` at entry points.
- `src/proxy.ts` refreshes the Supabase session, attaches `x-request-id`, rejects cross-origin unsafe API writes, and redirects unauthenticated or insufficiently privileged users away from `/admin`.
- `src/lib/logging.ts` is `server-only` and emits structured JSON logs.
- `src/lib/supabase/admin.ts` is server-only and uses the service role key; it must never be imported into client code.
- `src/hooks/` holds client data hooks and the Zustand store; `src/components/ui/` holds shadcn/ui primitives; `src/components/motion/` holds presentation helpers; `src/lib/analytics/` computes admin analytics (rendered with Recharts).

## Domain boundaries

| Area | Implementation | Notes |
| --- | --- | --- |
| Catalog / campaigns | `src/lib/commerce/catalog.ts`, `campaigns.ts` | Reads from Supabase with public/staff policies. |
| Pricing | `src/lib/commerce/pricing.ts` | Server-authoritative totals; caps discounts by coupon and campaign maxima. |
| Coupons | `src/lib/commerce/coupon-rules.ts` | Pure eligibility rules; no database or UI dependencies. |
| Orders | `src/lib/commerce/orders.ts`, `src/lib/orders.ts` | Transactional order persistence through database RPCs. |
| Store config | `src/app/api/store/route.ts`, `src/lib/server-store.ts` | `bjp:config` writes require `settings.manage`; PIN fields are stripped from reads. |
| Payments | `src/lib/payments/` | Provider abstraction, MTN MoMo RequestToPay, server verification, callback audit log and reconciliation flags. |
| Authorization | `src/lib/auth/` | Role/permission mapping, route guards and API authorization helpers. |

## Runtime safety rules

1. Never trust client-supplied money fields; totals come from the database.
2. Settlement requires verified provider data and a validated local transition.
3. Protected APIs fail closed when Supabase is not configured.
4. Service-role and MTN MoMo API credentials (`API_USER`, `API_KEY`, `COLLECTION_SUBSCRIPTION_KEY`) are strictly server-only.
5. Rate-limit identity only trusts proxy headers when explicitly configured.

See [SECURITY.md](SECURITY.md), [PAYMENT_INTEGRATION.md](PAYMENT_INTEGRATION.md) and [DATABASE_MIGRATIONS.md](DATABASE_MIGRATIONS.md).
