# BRIELLE JUICI PRESS — SEO Content Engine & Editorial Strategy

This document defines the sustainable SEO & AI visibility content strategy for **BRIELLE JUICI PRESS**, designed to increase organic Google discovery, answer-engine citations, product evaluation confidence, and customer trust without fabricated claims or automatic publishing of unapproved articles.

---

## 1. Recommended Content Categories

| ID | Category | Focus & Customer Purpose | Primary Funnel Role | Default Hub Destination |
| --- | --- | --- | --- | --- |
| `brand` | Brand Story & Cold-Press Craft | Pressery methodology in Adjei-Kojo, Accra; zero added sugar / zero added water commitment; corporate quality trust | Authority & Entity Grounding | `/about` |
| `product-education` | Product & Ingredient Guides | Factual package comparisons (`24 / 40 / 60 × 350ml`), verified fruit ingredient notes, cold storage & serving tips | Commercial Consideration | `/menu` & `/catalog/[slug]` |
| `customer-info` | Ordering, Delivery & Store Policies | Online checkout guide, Accra delivery fees & hours, MTN Mobile Money handset authorization, Cash on Delivery, cancellations & bulk ordering | Transactional Enablement | `/order` & `/contact#faq` |
| `informational` | Fruit Juice Craft & Storage Insights | Label literacy (`100% cold-pressed` vs concentrate), event beverage quantity math, warm-climate cold-chain awareness, culinary flavor pairings | Top-of-Funnel Discovery | `/menu` & `/reviews` |

---

## 2. Initial 20 SEO Article Ideas, Keyword & Search-Intent Mapping

All 20 topic blueprints live in `src/lib/seo/content-strategy.ts` and can be converted into editorial **Draft** records one click at a time inside Admin Marketing (`/admin/marketing` -> **SEO Content Studio**). No blueprint is auto-published.

| # | Working Headline | Primary Target Keyword | Search Intent | Category | Linked Products |
| --- | --- | --- | --- | --- | --- |
| 1 | Inside BRIELLE JUICI PRESS: How We Craft 100% Cold-Pressed Juice in Accra | `cold-pressed juice Accra Ghana` | Informational | `brand` | `the-royal-box`, `the-golden-box` |
| 2 | The BRIELLE Standard: Zero Added Sugar, Zero Added Water, Zero Shortcuts | `no added sugar fruit juice Ghana` | Informational | `brand` | `the-festive-box` |
| 3 | What Makes BRIELLE JUICI PRESS Different for Events & Corporate Gifting | `corporate juice gifting Accra` | Commercial | `brand` | `the-royal-box`, `the-golden-box` |
| 4 | From Adjei-Kojo to Your Door: Meet the Accra Team Behind BRIELLE | `BRIELLE JUICI PRESS Adjei-Kojo Accra` | Navigational | `brand` | `the-festive-box` |
| 5 | Customer Trust in Fresh Beverages: How BRIELLE Verifies Product Quality | `trusted fresh juice brand Ghana` | Informational | `brand` | `the-golden-box` |
| 6 | Royal vs Golden vs Festive Box: Which BRIELLE Juice Package Fits Your Occasion? | `BRIELLE juice boxes comparison` | Commercial | `product-education` | `the-royal-box`, `the-golden-box`, `the-festive-box` |
| 7 | Inside THE ROYAL BOX: Complete Guide to BRIELLE’s 60-Bottle Flagship Collection | `THE ROYAL BOX BRIELLE JUICI PRESS` | Commercial | `product-education` | `the-royal-box` |
| 8 | Inside THE GOLDEN BOX: 40-Bottle Executive Juice Guide for Teams & Families | `THE GOLDEN BOX cold-pressed juice` | Commercial | `product-education` | `the-golden-box`, `the-royal-box` |
| 9 | Inside THE FESTIVE BOX: Why 24 Chilled 350ml Bottles Suit Intimate Gatherings | `THE FESTIVE BOX 24 bottles juice` | Commercial | `product-education` | `the-festive-box`, `the-golden-box` |
| 10 | Ingredient Spotlight: Pineapple, Watermelon, Passionfruit, Ginger & Soursop in BRIELLE Blends | `natural fruit juice ingredients Ghana` | Informational | `product-education` | `the-golden-box`, `the-festive-box`, `the-royal-box` |
| 11 | How to Store and Serve Cold-Pressed Fruit Juice for Peak Freshness at Home | `how to store cold-pressed juice` | Informational | `product-education` | `the-festive-box`, `the-royal-box` |
| 12 | How to Order BRIELLE JUICI PRESS Online in Ghana: Step-by-Step Guide | `order fresh juice online Accra` | Transactional | `customer-info` | `the-festive-box`, `the-golden-box` |
| 13 | Juice Delivery in Accra: Coverage Hours, Fees & Free-Delivery Thresholds Explained | `fresh juice delivery Accra` | Transactional | `customer-info` | `the-royal-box`, `the-festive-box` |
| 14 | Paying with MTN Mobile Money vs Cash on Delivery at BRIELLE Checkout | `MTN Mobile Money juice order Ghana` | Transactional | `customer-info` | `the-festive-box` |
| 15 | Order Cancellations, Payment Verification & Support Policy at BRIELLE | `BRIELLE JUICI PRESS refund cancellation policy` | Navigational | `customer-info` | — |
| 16 | How Seasonal & Bulk Package Availability Works at BRIELLE JUICI PRESS | `bulk fresh juice order Accra` | Commercial | `customer-info` | `the-royal-box`, `the-golden-box`, `the-festive-box` |
| 17 | Cold-Pressed vs Concentrates & Juice Drinks: Understanding Beverage Labels | `cold pressed juice vs juice from concentrate` | Informational | `informational` | `the-festive-box` |
| 18 | Planning Drinks for Christmas Dinners, Office Mixers & Family Hosting in Accra | `party drinks planning Accra Ghana` | Commercial | `informational` | `the-royal-box`, `the-golden-box`, `the-festive-box` |
| 19 | Cold-Chain Awareness in Warm Climates: Why Chilled Fruit Juice Transport Matters | `chilled juice cold chain preservation` | Informational | `informational` | `the-golden-box` |
| 20 | Flavor Pairing Guide: Matching Tropical Fruit Blends with Brunch, Lunch & Dessert | `fruit juice food pairing ideas` | Informational | `informational` | `the-festive-box`, `the-golden-box` |

---

## 3. Internal-Linking Architecture (Hub-and-Spoke)

1. **Footer -> Journal Hub (`/journal`)**: Sitewide navigation entry point without adding clutter to the primary customer header bar.
2. **Journal Index (`/journal`) -> Articles (`/journal/[slug]`) & Storefront Pillars**: Organizes published guides by category and links cleanly to `/menu`, `/about`, `/order`, and `/contact#faq`.
3. **Articles (`/journal/[slug]`) -> Related Products (`/catalog/[slug]`) & Action Pages**: Every article supports curated internal links (`internal_links`) and automatic product card embeds (`related_product_slugs`) hydrated live from Supabase pricing and stock.
4. **Product Pages (`/catalog/[slug]`) -> Related Published Guides (`/journal/[slug]`)**: Product detail pages automatically surface relevant approved guides referencing that product slug, reinforcing semantic context for both crawlers and shoppers.
5. **Dynamic Discovery (`/sitemap.xml` & `/llms.txt`)**: Only approved, published articles appear in XML sitemaps and `/llms.txt`. Drafts, in-review items, and unapproved articles are never exposed.

---

## 4. Publishing Workflow & Mandatory Approval Gate

Editorial lifecycle states enforced at **both** the API layer and PostgreSQL check-constraint / RLS layer:

1. `draft` — Initial outline or authored copy visible only to authenticated staff/managers in `/admin/marketing`.
2. `in_review` — Fact-checked for grounded ingredients, live prices, no medical/health claims, complete SEO title, meta description, valid slug, and descriptive image alt text.
3. `approved` — Manager/Admin marks the draft explicitly approved (`approved_by`, `approved_at` stamped server-side). **Required prerequisite before publishing.**
4. `published` — Live at `/journal/[slug]`, indexed by `sitemap.xml` / `/llms.txt`, and exposed with Schema.org `Article` JSON-LD (`datePublished`, `dateModified`, `author`, `publisher`).
5. `archived` — Removed from public `/journal`, `sitemap.xml`, and JSON-LD without losing historical records.

Database constraint guarantee:
`status <> 'published' or (approved_at is not null and published_at is not null)` — unapproved content cannot be published automatically or directly inserted as `published`.

---

## 5. Editorial Standards Checklist

- Answer genuine customer questions clearly in natural language (avoid keyword stuffing).
- Never invent nutritional values, medical treatments, disease prevention claims, third-party awards, or fabricated reviews.
- Cite authoritative public standards cleanly (`sources` array) when explaining food-safety temperatures or juice labeling definitions (e.g., Codex Alimentarius STAN 247, FDA food safety).
- Keep all prices (`GHS`), pack counts (`350ml` boxes), delivery fees, opening hours (`8:00 AM – 8:00 PM`), and payment methods (`MTN Mobile Money`, `Cash on Delivery`) synchronized with live BRIELLE configuration.

---

## 6. Technical Architecture

- **SQL Migration:** `supabase/migrations/0027_editorial_articles.sql`
- **Strategy & Validation Engine:** `src/lib/seo/content-strategy.ts`
- **Server Persistence Layer:** `src/lib/seo/editorial.ts`
- **API Endpoints:** `GET/POST /api/editorial` and `GET/PATCH/DELETE /api/editorial/[id]` (guarded by `authorizeApi` with `marketing.read` / `marketing.update`)
- **Public SSR Routes:** `src/app/journal/page.tsx` and `src/app/journal/[slug]/page.tsx`
- **Admin Workflow UI:** Integrated tab inside `src/app/admin/marketing/view.tsx` (`src/components/admin/AdminEditorialStudio.tsx`)
- **Metadata & Schemas:** `buildArticleMetadata()`, `buildJournalIndexJsonLd()`, `buildArticleDetailJsonLd()`
