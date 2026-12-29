# BRIELLE Landing Page & Customer Sign-In Template

Archived reusable template from the original **BRIELLE JUICI PRESS** storefront (`src/app/view.tsx` and `src/app/login/page.tsx`) saved on 2026-12-29 when the landing hero and customer sign-in were removed from the live storefront.

## Included Files

- `LandingPageHeroTemplate.tsx` — Full original `HomeView` component including:
  - Editorial dark/emerald welcome hero section with split-text headline, centerpiece product imagery, floating botanicals, optional background video, and corner trust badges
  - Embedded quick social sign-in (`SocialAuthButtons`) + email auth dialog (`EmailAuthDialog`)
  - Legal links (`Privacy Policy | Terms of Service`) and trust strip (`100% Cold-Pressed`, `No Added Sugar`, `No Added Water`)
  - Dynamic section renderer (`marquee`, `featured_products`, `product_collections`, `video_showcase`, `brand_values`, `closing_cta`, promo banners)
  - 3D bottle inspection dialog (`Bottle3DStageLoader`) and studio-managed footer
- `CustomerLoginTemplate.tsx` — Original dedicated customer sign-in page (`/login`) with:
  - Brand lockup & tagline
  - OAuth social sign-in buttons (`SocialAuthButtons`)
  - Email/password auth form (`CustomerAuthForm`)
  - URL error mapping and safe redirect handling

## Reusing in Future Next.js / Tailwind Projects

1. Copy the desired component(s) into `src/app/` of the target Next.js project.
2. Ensure required UI & motion dependencies are installed (`lucide-react`, `gsap` if using `GsapHeroSequence`/`GsapStagger`, and your shadcn/Radix `Dialog` wrapper).
3. Wire up or replace the `@/components/auth/*`, `@/components/motion/*`, `@/components/brand/BrielleLogo`, and `@/lib/experience/*` imports with the target project's brand assets and auth provider.
4. Update logo paths (`/logo.png`), hero imagery (`/images/hero-bottles.png`), copy, and brand CSS custom properties (`--bjp-accent`, `--bjp-accent-bright`, `--bjp-surface`, `--bjp-cta-from`, `--bjp-cta-to`, `--bjp-cta-text`, `--bjp-border`, `--bjp-glow`).

> **Note:** This folder is excluded from TypeScript compilation in `tsconfig.json` so it does not affect the live BRIELLE build.
