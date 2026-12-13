# Authentication & Owner Security Model

BRIELLE JUICI PRESS separates public storefront browsing, customer account authentication, and single-owner administrative access.

## Customer Authentication Routes
- **`/account`**: Customer account portal (Sign In, Strong Password Registration, Password Reset, Profile, Saved Addresses, Orders, self-service TOTP 2FA setup, Change Password with current password verification, Session inspection, and Account Deletion).
- **`/login`** (plus legacy `/auth/login` redirect): Standalone customer sign-in, strong-password registration, and password reset entrypoint supporting `?next=` / `?redirect=` destinations.
- **`/auth/update-password`**: Password recovery completion page triggered by Supabase reset links, enforcing the 12-character strong password policy and revoking prior sessions on completion.
- **`/auth/callback` & `/auth/confirm`**: Rate-limited PKCE code exchange and OTP confirmation handlers with strict `safeRedirectPath` validation.

## Single-Owner Administrative Authentication (`/admin/login`)
- **Single Authorized Owner**: Administrative access is restricted exclusively to a single immutable internal user UUID configured on the server via `APP_OWNER_USER_ID` and `public.app_owner` (`owner_user_id`), verified against active `public.profiles` and server-assigned `user_roles` (`admin` / `super_admin`).
- **Fail-Closed Provisioning**: No public admin/owner registration endpoint exists, and `/admin` routes remain completely locked if owner provisioning is missing or inconsistent. Provision an authorized owner via `npm run owner:provision`.
- **Mandatory MFA (`AAL2`)**: Owner credentials at `POST /api/auth/admin/login` authenticate primary credentials (`AAL1`) and require TOTP MFA verification (or initial authenticated owner TOTP enrollment) via `POST /api/auth/admin/mfa/verify` before establishing a server-tracked `AAL2` admin session.
- **Server-Tracked Sessions & Timeouts**: Admin sessions use HMAC-SHA256 signed HttpOnly cookies (`__Host-bjp-admin-session` in production) backed by `public.admin_sessions` with a 15-minute idle timeout, an 8-hour absolute session limit, and epoch-based invalidation (`invalidate_owner_sessions`) on password rotation or global sign-out.
- **Privileged Reauthentication & Audit Trail**: Sensitive actions (settings config, role/status updates, staff invites, owner password rotation, product/image/ledger deletions, and payment reconciliation actions) enforce a 10-minute recent reauthentication window (`POST /api/auth/admin/reauth`) and append immutable records to `public.admin_audit_log`.
- **Layered Brute-Force Protection**: Admin login and MFA endpoints apply distributed rate limiting plus bounded exponential cooldowns (capped at 5 minutes to prevent permanent owner DoS) in `public.auth_lockouts`, returning non-enumerating errors and Sentry anomaly alerts.

## Verification
- Run `npm test` for unit and security hardening tests.
- Run `npm run security:verify` (`scripts/verify-phase02.mjs`) and `npm run db:verify-auth` (`scripts/verify-auth.mjs`) for repository and database verification.
