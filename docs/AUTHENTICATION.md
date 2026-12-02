# Authentication

## Provider and session handling

Authentication uses Supabase (`@supabase/ssr` and `@supabase/supabase-js`) with email/password sign-up and sign-in on `/account`. `src/proxy.ts` calls `updateSession()` from `src/lib/supabase/middleware.ts` to refresh sessions on each matched request. Confirmation links land on `/auth/callback` (PKCE) or `/auth/confirm` (token hash) and return to `/account`.

When Supabase environment variables are absent, protected routes redirect to `/account?error=auth_unavailable`, protected APIs return HTTP 503, and authorization helpers fail closed.

## Roles and permissions

The role catalogue in `0002_roles_and_permissions.sql` ranges from `customer` to `super_admin`. New users receive a `profiles` row and the `customer` role via the `on_auth_user_created` trigger. Staff/admin promotion is performed by an existing admin via `public.assign_user_role(target_user, new_role)`; self-escalation is blocked by triggers in `0008_phase02_security.sql`.

Permission checks are centralized in:

- `src/lib/auth/roles.ts` and `permissions.ts` — role catalogue and permission definitions.
- `src/lib/auth/route-permissions.ts` — `/admin/*` prefix to permission mapping.
- `src/lib/api-auth.ts` — `authorizeApi()` returns 401/403/503 as appropriate; unexpected errors are logged as structured JSON and return 500.
- `src/lib/auth/require-admin-route.ts` — server-component guard used by admin pages.
- `src/app/admin/layout.tsx` — additional staff-role guard for the admin segment.
- `src/proxy.ts` — edge-level session refresh, admin redirect and cross-origin write protection.

Bootstrap the first administrator once from the SQL editor:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'owner@example.com'
on conflict (user_id, role) do nothing;
```

## Removed client-side PIN gates

Client-side PIN gates were removed from `/admin/fulfil` and `/order`. `/admin/fulfil` is a server-protected route calling `requireAdminRoute('/admin/fulfil')` (`src/app/admin/fulfil/page.tsx:5`). The public order page has no PIN input (`src/app/order/page.tsx`).

`GET /api/store?key=bjp%3Aconfig` always deletes `pin` and `pin_hash` from its response (`src/app/api/store/route.ts:62-63`, `:88-90`). Writes to `bjp:config` require `settings.manage` (`src/app/api/store/route.ts:27`, `:103-127`).

## Verification

```bash
npm run db:verify-auth
npm run security:verify
npm run security:verify-live
```

`security:verify-live` requires a running server. Live role-session, ownership and authorization checks must be repeated in the target environment before go-live.

See [SECURITY.md](SECURITY.md) and [TESTING.md](TESTING.md).
