# Templates Library

Reusable templates preserved for this and future projects. Nothing in this folder is imported by the live website (`tsconfig.json` excludes `templates`). The `admin-login-template/` has been activated in `src/` for this site; keep the template and `src/` in sync if you change the console.

| Template | Description | How to reuse |
|---|---|---|
| [`admin-login-template/`](./admin-login-template/README.md) | Single-owner `/admin/login` console (credentials + TOTP MFA), zero database/Supabase/payment dependencies, with a protected `/admin` shell and zero-dependency auth helpers. | Copy `src/` files into a Next.js project, set `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET` (see `docs/provisioning.md`), optionally add noindex headers from its README. |
| [`removed-user-data-and-payment/`](./removed-user-data-and-payment/README.md) | Original public site files that collected user data (contact inquiry form), displayed accepted payment methods/FAQ, and redirected `/admin*` to the retired dashboard. | Copy individual files back only if a future project needs an inquiry form/payment UI; re-wire imports and review privacy/payment requirements before use. |

## Management model

The live site is a static public website: all editable content lives in `src/data/site.ts` and `src/data/products.ts`, and Vercel auto-deploys from GitHub. No database, user accounts, or payment processing is part of the active codebase.
