# Supabase backend (Phase 01 + Phase 02 + Phase 03)

Schema, RLS, auth, authorization, audit logging, commerce persistence and seed
data for BRIELLE JUICI PRESS. The storefront and admin UI are unchanged.
Protected routes and APIs fail closed when the Supabase environment variables
are absent.

## 1. Configure environment

Copy `.env.example` to `.env.local` and fill in the values from the Supabase
dashboard (Project Settings -> API):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
```

`SUPABASE_SERVICE_ROLE_KEY` is server-only. Never prefix it with `NEXT_PUBLIC_`
and never commit `.env.local`.

The two `NEXT_PUBLIC_*` values are inlined at build time, so set them before
`npm run build` in any deployment environment.

## 2. Apply migrations

Local stack (requires Docker):

```
npm run db:start
npm run db:reset
```

Remote project:

```
npx supabase login
npx supabase link --project-ref <project-ref>
npm run db:push
```

Migrations:

| File | Contents |
| --- | --- |
| `0001_initial_schema.sql` | Enums, 15 tables, constraints, indexes, RLS enablement |
| `0002_roles_and_permissions.sql` | Role catalogue (customer..super_admin) and `is_*` helpers |
| `0003_rls_policies.sql` | Per-table RLS policies |
| `0004_functions_and_triggers.sql` | Profile bootstrap, updated_at, privilege guards, inventory ledger |
| `0005_seed_data.sql` | Categories, 8 products, inventory, settings, campaigns, coupons, 12 legacy orders |
| `0006_grants.sql` | API role grants for tables, sequences and functions (RLS stays authoritative) |
| `0007_security_hardening.sql` | Revokes anon EXECUTE on privileged functions; restricts `store_settings` to staff |
| `0008_phase02_security.sql` | Admin audit log, self-escalation triggers, protected order financial fields, revoked anon helper access |
| `0009_phase02_least_privilege.sql` | Removes inherited PUBLIC/anon EXECUTE grants and anon access to the audit table |
| `0010_phase03_commerce.sql` | Idempotency keys, coupon redemptions, transactional order RPC, product archive guard, GHS delivery config and product-image storage |

`seed.sql` re-runs `0005` for local resets. Hosted projects created without the
default `public` schema grants need `0006`; without it PostgREST returns
`permission denied for table ...` even for the service role. `0007` must run
after `0006` because the blanket function grant in `0006` re-exposes
`assign_user_role` to `anon`. If the linked project cannot reach the database
over IPv6, either set `SUPABASE_DB_PASSWORD` and pass the project's connection
pooler URL with `--remote=<pooler-db-url>`, or apply `0007` from the Supabase SQL
editor and mark it applied with
`npx supabase migration repair --status applied 0007 --project-ref <ref>`.
`0008` must run after `0007` and depends on `admin_audit_log` plus the role
helpers from `0002`. If applied manually, mark it with
`npx supabase migration repair --status applied 0008 --project-ref <ref>`.
`0009` must run after `0008` so it can revoke the grants inherited from `0006`,
including the ones on objects created by `0008`; if applied manually, mark it with
`npx supabase migration repair --status applied 0009 --project-ref <ref>`.
`0010` depends on `0002`, `0003`, `0005`, `0008` and `0009`: it reuses the role
helpers, the protected order columns, the seeded catalogue and the least-privilege
grant model. Apply it after `0009`; if applied manually, mark it with
`npx supabase migration repair --status applied 0010 --project-ref <ref>`.

## 3. Auth

- Email/password sign-up and sign-in from the existing `/account` page.
- Email confirmation links land on `/auth/callback` (PKCE) or `/auth/confirm`
  (token hash); both return to `/account`.
- New users get a `profiles` row and the `customer` role via the
  `on_auth_user_created` trigger.
- Promotion to staff/manager/admin/super_admin is done by an existing admin
  using `public.assign_user_role(target_user, new_role)`.

Bootstrap the first administrator once, from the SQL editor (runs as
`postgres`, which the role guard trusts):

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'owner@example.com'
on conflict (user_id, role) do nothing;
```

Set the dashboard Auth -> URL Configuration to include:

```
http://localhost:3000/auth/callback
http://localhost:3000/auth/confirm
https://<production-domain>/auth/callback
https://<production-domain>/auth/confirm
```

## 4. Verification

```
npm run db:types          # regenerate src/lib/supabase/database.types.ts
npm run db:verify         # anon RLS checks + service-role seed counts
npm run db:verify-auth    # sign-up trigger, customer RLS, order guards, admin promotion
npm run db:import-legacy  # idempotent re-import of .data/brielle_all_orders.json
npm run security:verify       # Phase 02 authorization and route protection checks
npm run security:verify-live  # live role-session and ownership tests (server must be running)
npm run commerce:migrate-orders  # idempotent legacy-order import, archive and report
npm run commerce:verify       # Phase 03 persistence and API checks
```

`commerce:migrate-orders` writes
`.data/brielle_all_orders.phase03-imported.json` and
`.data/phase03-order-migration-report.json`, then verifies that all 12 legacy
orders, their totals, statuses and order items are present in PostgreSQL. It is
safe to re-run. Keep the original `.data/brielle_all_orders.json` file until the
remote migration is verified.

`commerce:verify` performs static persistence checks by default. When the app
server is running it also checks the public catalogue/campaign/config APIs,
server-side pricing, and anonymous rejection of privileged commerce APIs. Set
`PHASE03_BASE_URL` to test a non-local deployment. The config API reports
`schemaReady: false` until `0010` is applied; runtime verification skips the
delivery-fee/threshold assertions in that state instead of reporting a false
pass.

`db:verify` and `db:verify-auth` load `.env.local` through `node --env-file`.
`db:verify-auth` creates a temporary customer and admin through the Auth admin
API, exercises the policies and triggers, then deletes both accounts. Expected:
22/22 checks passing, 12 legacy orders and 27 legacy order items, and no rows
left behind.

## 5. Demo mode

When the Supabase variables are absent, protected routes redirect to `/account?error=auth_unavailable`,
protected APIs return `503`, and only public catalogue/campaign reads and new
`bjp:order:*` writes remain available. No authorization helper no-ops in this
mode.

## 6. Security model summary

| Table | Read | Write |
| --- | --- | --- |
| `products`, `categories` | public (active rows) | manager+ |
| `inventory`, `inventory_movements` | staff+ | staff+ |
| `profiles` | own or staff | own (name/phone/avatar) or admin |
| `user_roles` | own or staff | admin only |
| `customer_addresses` | own or staff | own |
| `orders` | own or staff | authenticated checkout insert; staff updates |
| `order_items` | own order or staff | authenticated checkout insert; staff edits |
| `payments` | own or staff | admin (service role for webhooks) |
| `campaigns`, `coupons` | public (active) / staff | manager+ |
| `reviews` | approved public, own, staff | own pending insert; staff moderation |
| `store_settings` | staff (public read revoked in `0007`) | admin |
| `roles` | authenticated | no client writes |

Server-side guards live in `src/proxy.ts`, `src/app/admin/layout.tsx` and
`src/lib/api-auth.ts`. `src/lib/supabase/admin.ts` uses the service role key and
throws if imported in the browser.
