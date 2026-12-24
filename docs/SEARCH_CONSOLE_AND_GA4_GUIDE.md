# BRIELLE JUICI PRESS — Google Search Console, GA4 & Search Performance Guide

This guide covers all technical prerequisites already implemented in the repository, external setup actions required from the business owner, and the ongoing monthly SEO & organic conversion reporting workflow.

> Note: External services (**Google Search Console**, **Google Analytics 4**, **Google Business Profile**, and **Bing Webmaster Tools**) require manual account authentication and verification by the domain owner and are not automatically verified or connected in code.

---

## 1. Implemented Technical Prerequisites

### A. Domain Verification & Sitemaps
- Root layout ([src/app/layout.tsx](../src/app/layout.tsx)) reads `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` and `NEXT_PUBLIC_BING_SITE_VERIFICATION` (`msvalidate.01`) without hardcoding unverified tokens.
- Canonical URLs resolve cleanly against `NEXT_PUBLIC_SITE_URL` (`resolveSiteUrl()` in `src/lib/seo/site-config.ts`).
- XML Sitemap (`src/app/sitemap.ts`) dynamically publishes active public routes (`/`, `/menu`, `/about`, `/reviews`, `/contact`, `/order`, active `/catalog/[slug]`, and approved/published `/journal` articles only).
- `src/app/robots.ts` allows `Googlebot`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, and `PerplexityBot` across public storefront routes while blocking `/admin/`, `/api/`, `/account`, `/checkout`, `/orders`, `/login`, and `/auth/`.

### B. Privacy-Safe, Consent-Aware Google Analytics 4 (`GA4`)
- Telemetry module: [src/lib/analytics/ga4.ts](../src/lib/analytics/ga4.ts)
- Consent controller: [src/components/analytics/GoogleAnalyticsConsent.tsx](../src/components/analytics/GoogleAnalyticsConsent.tsx)
- Strict CSP integration: [src/lib/security/csp.ts](../src/lib/security/csp.ts) permits `googletagmanager.com` and `google-analytics.com` **only** when `NEXT_PUBLIC_GA_MEASUREMENT_ID` matches `^G-[A-Z0-9]{6,14}$`.
- Consent & PII rules:
  - No `gtag.js` script loads or sends hits before explicit customer acceptance (`Accept Analytics`).
  - `/admin/*` and `/api/*` routes are excluded from customer telemetry.
  - Sensitive query parameters (`email`, `phone`, `msisdn`, `token`, `code`, `password`, `secret`, `otp`, `reference`, `orderId`) and values containing `@` are stripped cleanly by `sanitizeAnalyticsPagePath()`.
  - `purchase` fires cleanly once per `orderNumber` (`localStorage` + session guard) only after Cash on Delivery placement or server-verified MTN Mobile Money settlement (`effectiveStatus === 'successful'`), with **zero** personal contact details, payment credentials, or PINs attached.

### C. Instrumented E-commerce Events
1. `page_view` — Customer route navigation via `GoogleAnalyticsTracker`.
2. `view_item_list` — Homepage featured grid (`home_featured`) and filtered menu grid (`menu_catalog`).
3. `select_item` — Clicks from featured, menu, and related product cards into `/catalog/[slug]`.
4. `view_item` — Product detail page view (`currency: 'GHS'`, active price).
5. `add_to_cart` — Centralized in `useCartStore` (`addItem` and quantity increases).
6. `remove_from_cart` — Centralized in `useCartStore` (`removeItem` and quantity decreases).
7. `begin_checkout` — Checkout load when server quote resolves for active cart items.
8. `purchase` — Deduplicated server-verified order confirmation (`transaction_id`, `value`, `shipping`, `currency: 'GHS'`, `payment_type`, `items`).

---

## 2. Owner External Setup Checklist

### Step 1: Google Search Console
1. Sign in to [Google Search Console](https://search.google.com/search-console) using the business Google account.
2. Add a **Domain Property** (recommended) using DNS TXT verification with your domain registrar, **or** copy the HTML meta verification token into `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` in Vercel Environment Variables and redeploy.
3. Verify `/` (`HTML 200`), `/menu`, and a product page via **URL Inspection** -> **Test Live URL**.
4. Under **Sitemaps**, submit `https://<your-domain>/sitemap.xml` and confirm **Success** status.

### Step 2: Google Analytics 4
1. Create a GA4 Property (Reporting Time Zone: **Africa/Accra GMT+0**, Currency: **Ghanaian Cedi — GHS**) and Web Data Stream for the production domain.
2. Copy the Measurement ID (`G-XXXXXXXXXX`) into Vercel Environment Variables as `NEXT_PUBLIC_GA_MEASUREMENT_ID` and redeploy.
3. Visit the storefront, click **Accept Analytics**, and confirm events appear in GA4 **Admin -> DebugView / Realtime** without customer PII.
4. In GA4 **Admin -> Product links -> Search Console links**, connect your verified Search Console property.

### Step 3: Bing Webmaster Tools
1. Sign in to [Bing Webmaster Tools](https://www.bing.com/webmasters).
2. Import your verified property directly from Google Search Console, **or** set `NEXT_PUBLIC_BING_SITE_VERIFICATION` and verify via HTML meta tag.
3. Submit `https://<your-domain>/sitemap.xml`.

### Step 4: Google Business Profile (Physical Pressery / Pickup Dispatch)
1. Claim or create the profile for **BRIELLE JUICI PRESS** at `Janelle Apartment, Adjei-Kojo, Accra, Ghana`.
2. Ensure Name, Address, Phone (`+233593953835` / `+233248021918`), Opening Hours (`Monday – Sunday, 8:00 AM – 8:00 PM`), and Website URL match the website and Schema.org `Store` graph consistently.

---

## 3. Ongoing SEO & Analytics Reporting Process

Review `/admin/analytics` alongside external Search Console and GA4 dashboards monthly (or weekly during festive campaigns):

| KPI | Primary Source | Review Focus |
| --- | --- | --- |
| **Organic Search Traffic** | GA4 -> Traffic acquisition -> Organic Search | Month-over-month sessions and engaged sessions |
| **Search Impressions** | Google Search Console -> Performance | Keyword footprint growth across Accra & cold-pressed juice terms |
| **Search Clicks** | Google Search Console -> Performance | Non-brand vs branded clicks |
| **Click-Through Rate (CTR)** | Google Search Console -> Pages / Queries | Pages with high impressions and `< 2%` CTR need tighter SEO title/meta copy |
| **Average Search Position** | Google Search Console -> Queries | Track striking-distance queries (positions 6–20) for FAQ/Journal reinforcement |
| **Indexed Pages** | Google Search Console -> Indexing -> Pages | Confirm public catalog & published `/journal/` pages are indexed while `/admin`, `/checkout`, `/orders`, `/account` remain excluded |
| **Product-Page Performance** | GSC `/catalog/` filter + GA4 `view_item` -> `add_to_cart` -> `purchase` | Identify drop-offs between organic landing views and cart additions |
| **Top Search Queries** | Google Search Console -> Queries | Inform new Journal drafts in `/admin/marketing` (`SEO Content Studio`) |
| **Organic Conversions & Revenue** | GA4 `purchase` filtered by Organic Search + `/admin/analytics` live order totals | Reconcile GA4 `transaction_id` counts against confirmed PostgreSQL orders |
