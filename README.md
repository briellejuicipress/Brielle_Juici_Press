# BRIELLE JUICI PRESS - Standalone Business Website

Lightweight, five-page public business website for **BRIELLE JUICI PRESS** (Accra, Ghana).

## Pages

1. **Home (`/`)** - Brand introduction, cold-pressed promise, curated gift box highlights, and signature blends snapshot.
2. **About Us (`/about`)** - Brand story, business & product philosophy, Adjei-Kojo craft workflow, and commitments.
3. **Our Products (`/products`)** - Interactive filter between the 3 curated boxes (`THE ROYAL BOX`, `THE GOLDEN BOX`, `THE FESTIVE BOX`) and the 6 signature cold-pressed blends (`Golden Passion`, `Cool Tropics`, `Crimson Gold`, `Ginger Zing`, `Tropic Mist`, `Sweet Melon`) with direct WhatsApp order links.
4. **Ordering & Delivery (`/delivery`)** - 3-step direct ordering guide, ordering channels, Accra delivery fees (`GH₵ 10` standard, free over `GH₵ 150`), hours (`Monday - Sunday, 8:00am - 8:00pm`), comparison table, cold-storage care guide, and ordering FAQs.
5. **Contact Us (`/contact`)** - Adjei-Kojo address, clickable phone/WhatsApp/email channels, and FAQs.

## Architecture & Maintainability

- **Framework:** Next.js App Router + TypeScript + Tailwind CSS v4 (static public site, no database, no user accounts, no payment processing).
- **Centralized Content:** Update business details, phone numbers, and hours in `src/data/site.ts`; update products, prices, and FAQs in `src/data/products.ts`.
- **Owner Console (`/admin/login`):** Optional single-owner console behind password + TOTP MFA (AAL2), implemented from `templates/admin-login-template/`. Fail-closed until `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, and `ADMIN_TOTP_SECRET` are configured as server-only Vercel env vars (see `templates/admin-login-template/docs/provisioning.md`). `noindex, nofollow` and `no-store` headers are applied to `/admin/*`.
- **SEO & Metadata:** Built-in `src/app/sitemap.ts`, `src/app/robots.ts`, `OpenGraph`/`Twitter` tags, and `Schema.org` JSON-LD (`Organization`, `LocalBusiness`, `ItemList`, `FAQPage`).
- **Templates:** See `templates/README.md` for the admin-login template and previously removed user-data/payment/admin code preserved for reuse in other projects.

## Local Development & Verification

```bash
pnpm install
pnpm lint
pnpm build
pnpm start
```

## Optional Environment Variables

- `NEXT_PUBLIC_SITE_URL` - Canonical public origin (defaults to `https://briellejuicipress.com`).
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` - Google Analytics 4 measurement ID.
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` - Google Search Console verification token.
- `NEXT_PUBLIC_BING_SITE_VERIFICATION` - Bing Webmaster verification token.

## Client Handover & Maintenance Guide

- **Business Info & Navigation (`src/data/site.ts`):** Edit company address, phone numbers (`0593953835 / 0248021918`), WhatsApp number, email (`briellejuicipress.info@gmail.com`), operating hours, delivery fee (`GH₵ 10`), free-delivery threshold (`GH₵ 150`), and future verified social links.
- **Products, Prices & FAQs (`src/data/products.ts`):** Update festive box prices/ingredients, signature blends, craft highlights, storage tips, or FAQ entries in plain TypeScript objects without touching page layouts.
- **Brand & Product Images (`public/`):** Replace `public/images/hero-bottles.png`, `public/products/*.png`, `public/logo.png`, or `public/favicon.ico` keeping matching filenames so Next.js Image Optimization automatically serves WebP/AVIF variants.
## Canonical Repository & Auto-Deploy

- **Repository:** `https://github.com/briellejuicipress/Brielle_Juici_Press`
- **Production branch:** `master` (connected to Vercel project `brielle-juici-press-website`, which serves `https://briellejuicipress.com`).
- Pushing a commit to `master` triggers a GitHub Actions build check (`pnpm lint && pnpm build`) and a Vercel production deployment automatically. No manual `vercel deploy` is needed.
- The retired e-commerce app is preserved on branch `legacy-ecommerce` and tag `legacy-ecommerce-backup` for reference only; it is not deployed.
- Owner console secrets (`ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `ADMIN_OWNER_EMAIL`) are stored as server-only Vercel environment variables, never in git.

For manual deployment only:
```bash
pnpm lint && pnpm build
npx vercel@latest deploy --prod --yes --project brielle-juici-press-website --scope briellejuicipress
```
