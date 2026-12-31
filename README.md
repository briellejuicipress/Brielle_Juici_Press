# BRIELLE JUICI PRESS - Standalone Business Website

Lightweight, five-page public business website for **BRIELLE JUICI PRESS** (Accra, Ghana), with a private single-owner dashboard for instant content and image updates.

## Pages

1. **Home (`/`)** - Brand introduction, cold-pressed promise, curated gift box highlights, and signature blends snapshot.
2. **About Us (`/about`)** - Brand story, business & product philosophy, Adjei-Kojo craft workflow, and commitments.
3. **Our Products (`/products`)** - Interactive filter between the 3 curated boxes (`THE ROYAL BOX`, `THE GOLDEN BOX`, `THE FESTIVE BOX`) and the 6 signature cold-pressed blends (`Golden Passion`, `Cool Tropics`, `Crimson Gold`, `Ginger Zing`, `Tropic Mist`, `Sweet Melon`) with direct WhatsApp order links.
4. **Ordering & Delivery (`/delivery`)** - 3-step direct ordering guide, ordering channels, Accra delivery fees (`GH₵ 10` standard, free over `GH₵ 150`), hours (`Monday - Sunday, 8:00am - 8:00pm`), comparison table, cold-storage care guide, and ordering FAQs.
5. **Contact Us (`/contact`)** - Adjei-Kojo address, clickable phone/WhatsApp/email channels, and FAQs.

## Architecture & Maintainability

- **Framework:** Next.js App Router + TypeScript + Tailwind CSS v4 (no user accounts, no checkout, no payment processing).
- **Instant Content Publishing:** All visible copy, business details, hours, contact/WhatsApp details, delivery pricing, products & prices, craft steps, storage tips, FAQs, SEO titles, and image URLs live in one validated `SiteContent` object (`src/lib/content-schema.ts`, factory defaults in `src/data/default-content.ts`). The public pages are dynamic and read live content via `getSiteContent()` from `src/lib/content-store.ts`, so publishing in `/admin` updates the website immediately without a rebuild.
- **Storage:** A **private** Vercel Blob store (`CONTENT_BLOB_READ_WRITE_TOKEN`) holds `site-content.json` plus up to 15 `content-history/` snapshots for rollback. A **public** Vercel Blob store (`BLOB_READ_WRITE_TOKEN`) holds uploaded images (logo, hero, and 3 gift box photos) with random suffixes to avoid stale caches. Vercel Blob stores are either all-private or all-public, so two stores are required. Magic-byte validation restricts uploads to PNG, JPG, WEBP, or AVIF up to 5 MB. Without the tokens, the site safely renders factory defaults and saving/uploads are disabled.
- **Owner Dashboard (`/admin`):** Password + TOTP MFA (AAL2) at `/admin/login`, then tabbed editing for every section, image uploads, JSON backup/import, snapshot history/restore, and reset to original content. Admin APIs require a valid session and a same-origin request. Fail-closed until `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, and `ADMIN_TOTP_SECRET` are configured as server-only Vercel env vars (see `templates/admin-login-template/docs/provisioning.md`). `noindex, nofollow` and `no-store` headers are applied to `/admin/*`.
- **SEO & Metadata:** Built-in `src/app/sitemap.ts`, `src/app/robots.ts`, `OpenGraph`/`Twitter` tags, and `Schema.org` JSON-LD (`Organization`, `LocalBusiness`, `ItemList`, `FAQPage`).
- **Templates:** See `templates/README.md` for the admin-login template and previously removed user-data/payment/admin code preserved for reuse in other projects.

## Local Development & Verification

```bash
pnpm install
pnpm lint
pnpm build
pnpm start
```

## Environment Variables

- `CONTENT_BLOB_READ_WRITE_TOKEN` - **Server-only.** Read/write token for the private Vercel Blob store holding live site content and rollback snapshots.
- `BLOB_READ_WRITE_TOKEN` - **Server-only.** Read/write token for the public Vercel Blob store holding uploaded brand/product images.
- Create both Blob stores in the Vercel dashboard; never commit their tokens.
- `ADMIN_SESSION_SECRET`, `ADMIN_PASSWORD_HASH`, `ADMIN_TOTP_SECRET`, `ADMIN_OWNER_EMAIL` - **Server-only.** Single-owner console credentials.
- `NEXT_PUBLIC_SITE_URL` - Canonical public origin (defaults to `https://briellejuicipress.com`).
- `NEXT_PUBLIC_GA_MEASUREMENT_ID` - Google Analytics 4 measurement ID.
- `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` - Google Search Console verification token.
- `NEXT_PUBLIC_BING_SITE_VERIFICATION` - Bing Webmaster verification token.

## Owner Handover Guide

1. Sign in at `/admin/login` with the owner password and authenticator app code.
2. Use the sidebar to edit text, prices, phone numbers, hours, FAQs, SEO titles, and images. Shortcuts such as `{primaryPhone}`, `{hours}`, `{fee}`, and `{threshold}` keep global business details in sync across pages.
3. Click **Publish changes** to make edits live immediately. A snapshot of the previous version is saved automatically.
4. Use **History & Backup** to download a JSON backup, import one, restore a previous snapshot, or reset to the original launch content.
5. To replace a photo, open **Images**, choose a replacement PNG/JPG/WEBP/AVIF (max 5 MB), then click **Publish changes**.

## Canonical Repository & Auto-Deploy

- **Repository:** `https://github.com/briellejuicipress/Brielle_Juici_Press`
- **Production branch:** `master` (connected to Vercel project `brielle-juici-press-website`, which serves `https://briellejuicipress.com`).
- Pushing a commit to `master` triggers a GitHub Actions build check (`pnpm lint && pnpm build`) and a Vercel production deployment automatically. No manual `vercel deploy` is needed.
- The retired e-commerce app is preserved on branch `legacy-ecommerce` and tag `legacy-ecommerce-backup` for reference only; it is not deployed.
- Owner console secrets and both Blob tokens (`CONTENT_BLOB_READ_WRITE_TOKEN`, `BLOB_READ_WRITE_TOKEN`) are stored as server-only Vercel environment variables, never in git.

For manual deployment only:
```bash
pnpm lint && pnpm build
npx vercel@latest deploy --prod --yes --project brielle-juici-press-website --scope briellejuicipress
```
