# BRIELLE JUICI PRESS — Search & AI Crawler Policy

This policy documents how `src/app/robots.ts` and `src/proxy.ts` handle traditional search engines, AI search discovery, user-initiated AI retrieval, and model-training crawlers without altering authentication or business logic.

## 1. Crawler Separation

| User-Agent | Purpose | Policy in `robots.txt` |
| --- | --- | --- |
| `Googlebot` | Google organic search indexing | Allowed on public catalog & informational routes; disallowed on private operational routes |
| `Bingbot` | Bing search & Microsoft Copilot grounding | Allowed on public catalog & informational routes; disallowed on private operational routes |
| `OAI-SearchBot` | ChatGPT Search discovery & citations | Allowed on public catalog & informational routes (independent of `GPTBot`) |
| `ChatGPT-User` | Real-time user-initiated browsing in ChatGPT | Allowed on public catalog & informational routes |
| `PerplexityBot` | Perplexity AI search discovery | Allowed on public catalog & informational routes |
| `GPTBot` | OpenAI model-training corpus crawler | Controlled strictly by `AI_TRAINING_CRAWLERS` (`inherit` default, `allow`, or `disallow`) |
| `*` | General automated crawlers | Allowed on public routes; disallowed on private routes |

## 2. Owner-Controlled Model Training Toggle

`OAI-SearchBot` and `ChatGPT-User` remain explicitly permitted regardless of the `GPTBot` setting so ChatGPT Search visibility does not silently depend on model-training rules:

- `AI_TRAINING_CRAWLERS=inherit` (default): No separate `GPTBot` override is emitted; `GPTBot` falls back to the general `*` rule until the business owner sets an explicit choice.
- `AI_TRAINING_CRAWLERS=allow`: Emits an explicit `User-agent: GPTBot` allow rule for public storefront paths and disallows private paths.
- `AI_TRAINING_CRAWLERS=disallow`: Emits `User-agent: GPTBot` with `Disallow: /` to opt out of OpenAI training crawls while preserving `OAI-SearchBot` and `ChatGPT-User` discovery.

## 3. Public vs Protected Paths

- **Allowed public paths:** `/`, `/menu`, `/catalog`, `/catalog/`, `/about`, `/reviews`, `/contact`, `/order`, `/llms.txt`
- **Disallowed private paths:** `/admin/`, `/api/`, `/account`, `/checkout`, `/orders`, `/login`, `/auth/`

> Note: `robots.txt` directives guide compliant crawlers only and do not provide access control. Sensitive routes remain protected by server-side Supabase authentication, role checks, RLS, and `X-Robots-Tag: noindex, nofollow` headers in `src/proxy.ts`.

## 4. Machine-Readable Discovery Aids

- `/sitemap.xml` — Authoritative URL discovery backed by active database products (`src/app/sitemap.ts`).
- `/llms.txt` — Concise, factual Markdown brand, catalog, pricing, delivery, payment, and FAQ index (`src/app/llms.txt/route.ts`). Treated strictly as an experimental discovery aid alongside semantic HTML, JSON-LD, `robots.txt`, and `sitemap.xml`.
