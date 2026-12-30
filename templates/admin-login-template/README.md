# `/admin/login` — Single-Owner Admin Template

Reusable, self-contained owner-login template for the standalone static Next.js website (and other future projects).

**Provenance:** extracted and simplified from the retired e-commerce app (`briellejuicipress/Brielle_Juici_Press`, `src/app/admin/login/page.tsx`, `src/app/admin/login/view.tsx`, `docs/AUTHENTICATION.md`). The original depended on Supabase, `admin_sessions` tables, shadcn UI, and customer/payment tables. This template keeps the same two-step **Credentials → TOTP MFA (AAL2)** experience with **zero database, zero user accounts, and zero payment dependencies**.

> This template is **not active** on the live site. `/admin/login` currently returns 404. Copy the files into `src/` only when you decide to enable an owner console.

## Files

| Template path | Destination | Purpose |
|---|---|---|
| `src/app/admin/login/page.tsx` | `src/app/admin/login/page.tsx` | Server-page gate; redirects valid sessions, passes sanitized `next` |
| `src/app/admin/login/view.tsx` | `src/app/admin/login/view.tsx` | Client UI (owner email/password, TOTP verify/enroll, cooldown, notices) |
| `src/app/api/admin/auth/login/route.ts` | `src/app/api/admin/auth/login/route.ts` | Password check + short-lived MFA challenge cookie |
| `src/app/api/admin/auth/mfa/enroll/route.ts` | `src/app/api/admin/auth/mfa/enroll/route.ts` | Returns `otpauth://` URI / manual secret (optional QR) |
| `src/app/api/admin/auth/mfa/verify/route.ts` | `src/app/api/admin/auth/mfa/verify/route.ts` | TOTP check + signed HttpOnly admin session cookie |
| `src/app/api/admin/auth/logout/route.ts` | `src/app/api/admin/auth/logout/route.ts` | Clears session and pending cookies |
| `src/app/admin/page.tsx`, `sign-out-button.tsx` | `src/app/admin/` | Minimal protected console shell |
| `src/lib/admin-auth.ts` | `src/lib/admin-auth.ts` | scrypt hashing, RFC 6238 TOTP, HMAC-signed sessions, rate limiting |
| `src/lib/safe-redirect.ts` | `src/lib/safe-redirect.ts` | Internal `/admin` redirect allowlist |

Dependencies: Next.js App Router + `lucide-react` + Tailwind CSS (already in this project). No new packages required.

## Enable it

1. Copy the files above into `src/` (keep the same paths).
2. Set **server-only** environment variables in Vercel (`NEXT_PUBLIC_*` must never be used):
   - `ADMIN_SESSION_SECRET` — 32+ random characters
   - `ADMIN_PASSWORD_HASH` — `scrypt$<saltHex>$<hashHex>`
   - `ADMIN_TOTP_SECRET` — Base32 secret (scan into your authenticator app)
   - `ADMIN_OWNER_EMAIL` *(optional)* — exact owner email allowlist
3. Generate credentials locally (see `docs/provisioning.md`).
4. Optional QR code: `pnpm add qrcode` and uncomment the `qrCode` line in `mfa/enroll/route.ts`.
5. Re-add an `/admin` redirect in `next.config.ts` only if you want a legacy URL to point here.
6. Run `pnpm lint && pnpm build`, deploy, then verify `/admin/login` shows **Owner Administration** and `/` still serves the public site.

## How to manage the standalone static website from templates without complications

**Recommended architecture: "Typed content files + templates, Git as the CMS"** — no database, no ORM, no migrations, no user tables.

1. **Source of truth stays in code:** `src/data/site.ts` (brand, hours, contact, delivery) and `src/data/products.ts` (boxes, blends, highlights, FAQs) are already centralized and typed. Page layouts consume those objects.
2. **Store reusable UI/layout templates in `templates/`:** keep this admin template plus any future landing/section templates alongside `templates/removed-user-data-and-payment/`; exclude `templates/` from `tsconfig.json` (`exclude: ["node_modules", "templates"]`) so archived templates never affect builds.
3. **Choose the least complicated editing workflow:**
   - **Simplest (recommended):** connect the repo to GitHub and edit `src/data/*` in GitHub's web editor or locally, then push → Vercel auto-deploys. The owner console is then only a small protected status/preview page behind `/admin/login`.
   - **In-browser editing (only if non-technical owners need it):** add a single `content/site.json` + `content/products.json` validated by a strict schema (Zod) on save. Have the server route (protected by `readAdminSession()`, plus recent re-auth for writes) commit the validated JSON through the **GitHub Contents API** using a fine-grained PAT/GitHub App scoped to this one repo. Never write to the local filesystem on Vercel (ephemeral/read-only) and never add a database just for a handful of text fields. Vercel rebuilds automatically from the commit.
4. **Template reuse for new projects:** copy `templates/admin-login-template/` into the new project, pass `brandName` / `returnHref` props to `AdminLoginView`, and set fresh `ADMIN_*` secrets per project. No brand-specific imports are baked in.
5. **Deployment protection as a second layer:** enable Vercel Deployment Protection for preview deployments so admin routes are never publicly indexed (`X-Robots-Tag: noindex, nofollow` is also set in the template's `next.config.ts` snippet below).

```ts
// Optional addition to next.config.ts when /admin is enabled:
{
  source: "/admin/:path*",
  headers: [
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
    { key: "Cache-Control", value: "no-store" },
  ],
}
```

## Security properties (fail-closed)

- Single owner only: no public registration, no user table, no roles to manage.
- Password stored as `scrypt` hash; verified with `timingSafeEqual`; auth challenge expires in 5 minutes.
- TOTP (RFC 6238, 30s, ±1 step) required for every session (AAL2).
- HMAC-SHA256 signed `__Host-` HttpOnly cookie in production (`Secure`, `SameSite=Lax`), 15-minute idle + 8-hour absolute expiry.
- Bounded exponential cooldown on failed login/MFA (cap 5 minutes), non-enumerating error messages.
- `safeAdminRedirect` blocks open redirects; all secrets are server-only env vars.

For multi-instance scale, replace the in-memory cooldown map in `src/lib/admin-auth.ts` with Vercel KV/Upstash; for a single-owner static site the in-memory limiter is sufficient.
