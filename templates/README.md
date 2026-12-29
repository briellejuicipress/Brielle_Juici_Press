# BRIELLE Reusable Templates Archive

Archived from **BRIELLE JUICI PRESS** on 2026-12-29 for reuse in future Next.js / Tailwind / Supabase projects.

> **Note:** This entire directory is excluded from TypeScript compilation in `tsconfig.json` and does not affect the live production build.

## Templates

1. **`landing-page-template/`**
   - `LandingPageHeroTemplate.tsx` — Original editorial dark/emerald homepage hero with split-text headline, centerpiece product imagery, floating botanicals, optional video, social/email sign-in, legal links, and trust strip.
   - `CustomerLoginTemplate.tsx` — Original dedicated customer `/login` page.
   - `README.md` — Customization and setup notes.

2. **`customer-auth-template/`**
   - `app/account/` — Customer account & saved delivery addresses UI.
   - `app/auth/` — OAuth callback, email confirm, login, and update-password routes.
   - `app/orders/` — Customer order history & tracking pages.
   - `app/api/account/` — Customer account, profile, and addresses API handlers.
   - `app/api/auth/providers/` — Enabled OAuth provider config endpoint.
   - `components/auth/` — `ConnectedAccountsCard.tsx`, `CustomerAuthForm.tsx`, `EmailAuthDialog.tsx`, `SocialAuthButtons.tsx`.

3. **`payment-checkout-template/`**
   - `lib/payments/` — Full payment abstraction layer (MTN MoMo config & client, callbacks, state machine, reconciliation, verification, audit logging, validation, types).
   - `app/api/payments/` — Payment API endpoints (`admin`, `channels`, `initialize`, `mtn/callback`, `reconcile`, `status/[reference]`, `verify`).
   - `app/checkout/` — Checkout flow and order confirmation page.

4. **`admin-login-template/`** *(reference copy — live `/admin/login` remains active)*
   - `app/admin/login/` — Single-owner Admin login page and view.
   - `components/auth/` — `AdminReauthDialog.tsx`, `MfaEnrollmentCard.tsx`, `PasswordField.tsx`.
