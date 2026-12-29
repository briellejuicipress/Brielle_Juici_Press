import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  buildAboutJsonLd,
  buildContactJsonLd,
  buildFaqPageSchema,
  buildHomeJsonLd,
  buildMenuJsonLd,
  buildProductDetailJsonLd,
  buildReviewsJsonLd,
} from '../src/lib/seo/json-ld.ts';
import {
  buildAbsoluteUrl,
  buildBrielleFaqs,
  buildNoIndexMetadata,
  buildPageMetadata,
  buildProductMetadata,
  buildRobotsRules,
  isValidProductSlug,
  PUBLIC_SITEMAP_ROUTES,
  resolveAiTrainingCrawlerPolicy,
  resolveSiteUrl,
} from '../src/lib/seo/site-config.ts';
import type { CatalogProduct } from '../src/lib/commerce/types.ts';
import { ensureGtagStub, type Ga4CommandTarget } from '../src/lib/analytics/ga4.ts';

function readWorkspace(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

test('resolveSiteUrl normalizes environment origins safely', () => {
  const originalSiteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  const originalVercelUrl = process.env.VERCEL_URL;
  try {
    process.env.NEXT_PUBLIC_SITE_URL = 'https://shop.briellejuicipress.com/';
    assert.equal(resolveSiteUrl(), 'https://shop.briellejuicipress.com');
    assert.equal(buildAbsoluteUrl('/menu'), 'https://shop.briellejuicipress.com/menu');

    delete process.env.NEXT_PUBLIC_SITE_URL;
    process.env.VERCEL_URL = 'brielle-preview.vercel.app';
    assert.equal(resolveSiteUrl(), 'https://brielle-preview.vercel.app');
  } finally {
    if (originalSiteUrl === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = originalSiteUrl;
    if (originalVercelUrl === undefined) delete process.env.VERCEL_URL;
    else process.env.VERCEL_URL = originalVercelUrl;
  }
});

test('page and product metadata helpers generate unique canonicals, OpenGraph, Twitter, and noindex states', () => {
  const menuMeta = buildPageMetadata({
    title: 'Menu & Festive Boxes',
    description: 'Explore cold-pressed juices in Accra.',
    canonicalPath: '/menu',
    keywords: ['cold-pressed juice'],
  });

  assert.equal(menuMeta.alternates?.canonical, '/menu');
  assert.equal(menuMeta.openGraph?.url, '/menu');
  assert.equal((menuMeta.robots as { index?: boolean })?.index, true);

  const sampleProduct: CatalogProduct = {
    id: 'prod-1',
    name: 'THE ROYAL BOX',
    slug: 'the-royal-box',
    subtitle: '60 × 350ml Bottles',
    description: 'Flagship festive cold-pressed hamper in Accra.',
    category: 'Packages',
    price: 1499,
    stock: 25,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Mint'],
    nutrition: { calories: 118, carbs: 27, protein: 1, fat: 0 },
    image: '/products/the-royal-box.png',
    rating: 0,
    reviews: 0,
  };

  const productMeta = buildProductMetadata(sampleProduct, 'the-royal-box');
  assert.equal(productMeta.alternates?.canonical, '/catalog/the-royal-box');
  assert.match(String(productMeta.title), /THE ROYAL BOX.*GH₵ 1,499/);
  assert.equal(productMeta.openGraph?.url, '/catalog/the-royal-box');

  const missingMeta = buildProductMetadata(null, 'missing-slug');
  assert.equal((missingMeta.robots as { index?: boolean; follow?: boolean })?.index, false);
  assert.equal((missingMeta.robots as { index?: boolean; follow?: boolean })?.follow, false);

  const privateMeta = buildNoIndexMetadata('Admin Console');
  assert.equal((privateMeta.robots as { index?: boolean })?.index, false);
});

test('robots.txt blocks private routes, exposes sitemap, and keeps public routes crawlable', () => {
  assert.match(readWorkspace('src/app/robots.ts'), /buildRobotsRules/);
  const result = buildRobotsRules();
  const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
  const primary = rules[0];

  assert.ok(primary);
  const disallow = Array.isArray(primary.disallow) ? primary.disallow : [primary.disallow];
  for (const blocked of ['/admin/', '/api/', '/account', '/checkout', '/orders', '/login', '/auth/']) {
    assert.ok(disallow.includes(blocked), `robots must disallow ${blocked}`);
  }
  assert.match(String(result.sitemap), /\/sitemap\.xml$/);
});

test('public routes have unique metadata/canonicals and private routes enforce noindex layouts', () => {
  const publicPages = [
    'src/app/page.tsx',
    'src/app/menu/page.tsx',
    'src/app/catalog/page.tsx',
    'src/app/about/page.tsx',
    'src/app/reviews/page.tsx',
    'src/app/contact/page.tsx',
    'src/app/order/page.tsx',
  ];

  const titles = new Set<string>();
  const descriptions = new Set<string>();

  for (const pagePath of publicPages) {
    const src = readWorkspace(pagePath);
    if (pagePath === 'src/app/page.tsx') {
      assert.match(src, /(export const metadata: Metadata = buildPageMetadata\(|export async function generateMetadata\(\): Promise<Metadata>)/, `${pagePath} must declare metadata or generateMetadata`);
      assert.match(src, /return buildPageMetadata\(|export const metadata: Metadata = buildPageMetadata\(/, `${pagePath} must use buildPageMetadata`);
      assert.match(src, /canonicalPath:\s*'\/'/, `${pagePath} must preserve canonical /`);
    } else {
      assert.match(src, /export const metadata: Metadata = buildPageMetadata\(/, `${pagePath} must use buildPageMetadata`);
    }
    const titleMatch = src.match(/title:\s*(['"`])(.+?)\1|title:\s*(SITE_INFO\.defaultTitle)|(SITE_INFO\.defaultTitle)/);
    const descMatch = src.match(/description:\s*\n?\s*(['"`])(.+?)\1|description:\s*(SITE_INFO\.defaultDescription)|('100% cold-pressed fresh fruit juice[^']+')/);
    assert.ok(titleMatch, `${pagePath} must declare unique title`);
    assert.ok(descMatch, `${pagePath} must declare unique description`);
    const titleVal = titleMatch[2] ?? titleMatch[3] ?? titleMatch[4];
    const descVal = descMatch[2] ?? descMatch[3] ?? descMatch[4];
    assert.ok(!titles.has(titleVal), `Duplicate title in ${pagePath}`);
    assert.ok(!descriptions.has(descVal), `Duplicate description in ${pagePath}`);
    titles.add(titleVal);
    descriptions.add(descVal);
  }

  assert.match(readWorkspace('src/app/catalog/page.tsx'), /canonicalPath:\s*'\/menu'/);
  assert.match(readWorkspace('src/app/catalog/[slug]/page.tsx'), /export async function generateMetadata/);

  for (const privateLayout of [
    'src/app/admin/layout.tsx',
    'src/app/account/layout.tsx',
    'src/app/orders/layout.tsx',
    'src/app/checkout/layout.tsx',
    'src/app/login/layout.tsx',
    'src/app/auth/layout.tsx',
  ]) {
    assert.equal(existsSync(resolve(process.cwd(), privateLayout)), true, `Missing ${privateLayout}`);
    assert.match(readWorkspace(privateLayout), /buildNoIndexMetadata/);
  }
});

test('sitemap, proxy, next.config, and semantic HTML invariants hold cleanly', () => {
  const sitemapRoutes: readonly string[] = PUBLIC_SITEMAP_ROUTES.map((r) => r.path);
  assert.equal(sitemapRoutes.includes('/catalog'), false);
  const sitemapSrc = readWorkspace('src/app/sitemap.ts');
  assert.match(sitemapSrc, /getCachedActiveProducts/);
  assert.match(sitemapSrc, /\/catalog\/\$\{product\.slug\}/);

  const proxySrc = readWorkspace('src/proxy.ts');
  assert.match(proxySrc, /X-Robots-Tag/);
  assert.ok(proxySrc.includes('robots\\\\.txt'));
  assert.ok(proxySrc.includes('sitemap\\\\.xml'));

  const nextConfig = readWorkspace('next.config.ts');
  assert.match(nextConfig, /image\/avif/);
  assert.match(nextConfig, /image\/webp/);
  assert.match(nextConfig, /Cross-Origin-Resource-Policy.*cross-origin/);

  const homeView = readWorkspace('src/app/view.tsx');
  assert.match(homeView, /<main>/);
  assert.match(homeView, /<article/);
  assert.match(homeView, /2026 BRIELLE JUICI PRESS/);

  const contactView = readWorkspace('src/app/contact/view.tsx');
  assert.match(contactView, /<h2 className="font-bold text-white text-base">Pressery/);
  assert.ok(contactView.indexOf('id="faq-heading"') > contactView.indexOf('<h1'));
  assert.ok(contactView.indexOf('id="faq-heading"') < contactView.indexOf('<h3'));

  const orderView = readWorkspace('src/app/order/view.tsx');
  assert.match(orderView, /<main className=/);

  const loginPage = readWorkspace('src/app/login/page.tsx');
  assert.match(loginPage, /redirect\('\/menu'\)/);
});

test('dynamic product metadata handles out-of-stock, unpublished, updated prices, and invalid slugs safely', () => {
  assert.equal(isValidProductSlug('the-royal-box'), true);
  assert.equal(isValidProductSlug('bad slug!'), false);
  assert.equal(isValidProductSlug('../etc/passwd'), false);

  const invalidSlugMeta = buildProductMetadata(null, '../bad/slug');
  assert.equal((invalidSlugMeta.robots as { index?: boolean })?.index, false);
  assert.equal(invalidSlugMeta.alternates?.canonical, '/menu');

  const baseProduct: CatalogProduct = {
    id: 'prod-2',
    name: 'THE FESTIVE BOX',
    slug: 'the-festive-box',
    subtitle: '24 × 350ml Bottles',
    description: 'Holiday cold-pressed box.',
    category: 'Packages',
    price: 599,
    stock: 30,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Watermelon'],
    nutrition: { calories: 112, carbs: 25, protein: 1, fat: 0 },
    image: '/products/the-festive-box.png',
    rating: 0,
    reviews: 0,
  };

  const outOfStockMeta = buildProductMetadata({ ...baseProduct, stock: 0, status: 'Out of Stock' }, 'the-festive-box');
  assert.match(String(outOfStockMeta.title), /Out of Stock/);
  assert.equal((outOfStockMeta.robots as { index?: boolean })?.index, true);
  assert.equal(outOfStockMeta.other?.['product:availability'], 'out of stock');
  assert.equal(outOfStockMeta.other?.['product:price:currency'], 'GHS');

  const unpublishedMeta = buildProductMetadata({ ...baseProduct, isActive: false }, 'the-festive-box');
  assert.equal((unpublishedMeta.robots as { index?: boolean })?.index, false);

  const repricedMeta = buildProductMetadata({ ...baseProduct, price: 649 }, 'the-festive-box');
  assert.match(String(repricedMeta.title), /GH₵ 649/);
  assert.equal(repricedMeta.other?.['product:price:amount'], '649.00');

  const detailView = readWorkspace('src/app/catalog/[slug]/view.tsx');
  assert.match(detailView, /Available Sizes &amp; Pack Options/);
  assert.match(detailView, /100% cold-pressed/);
});

test('Schema.org JSON-LD builders emit valid Organization, WebSite, Store, Product, and BreadcrumbList graphs without fabricated data', () => {
  const sampleProduct: CatalogProduct = {
    id: 'prod-1',
    name: 'THE ROYAL BOX',
    slug: 'the-royal-box',
    subtitle: '60 × 350ml Bottles',
    description: 'Flagship Christmas festive cold-pressed hamper.',
    category: 'Packages',
    price: 1499,
    stock: 25,
    status: 'In Stock',
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Mint'],
    nutrition: { calories: 118, carbs: 27, protein: 1, fat: 0 },
    image: '/products/the-royal-box.png',
    rating: 0,
    reviews: 0,
  };

  const homeGraph = buildHomeJsonLd([sampleProduct]);
  assert.equal(homeGraph['@context'], 'https://schema.org');
  const homeTypes = homeGraph['@graph'].map((node) => node['@type']);
  assert.deepEqual(homeTypes, ['Organization', 'WebSite', 'Store', 'ItemList']);
  const homeIds = homeGraph['@graph'].map((node) => node['@id']).filter(Boolean);
  assert.equal(new Set(homeIds).size, homeIds.length);

  const contactGraph = buildContactJsonLd();
  const storeNode = contactGraph['@graph'].find((node) => node['@type'] === 'Store') as Record<string, unknown>;
  assert.ok(storeNode);
  assert.equal((storeNode.address as Record<string, unknown>).streetAddress, 'Janelle Apartment, Adjei-Kojo');
  assert.equal((storeNode.address as Record<string, unknown>).addressCountry, 'GH');
  assert.equal(storeNode.currenciesAccepted, 'GHS');

  const productNoReviews = buildProductDetailJsonLd({
    product: sampleProduct,
    sku: 'BJP-PKG-ROYAL-60',
    variants: [{ id: 'v1', sizeMl: 350, label: '60 × 350ml Bottles', price: 1499, currency: 'GHS' }],
    reviews: [],
    averageRating: null,
  });
  assert.ok(productNoReviews);
  const pNode = productNoReviews['@graph'].find((node) => node['@type'] === 'Product') as Record<string, unknown>;
  assert.ok(pNode);
  assert.equal(pNode.sku, 'BJP-PKG-ROYAL-60');
  assert.equal((pNode.offers as Record<string, unknown>).priceCurrency, 'GHS');
  assert.equal((pNode.offers as Record<string, unknown>).price, '1499.00');
  assert.equal((pNode.offers as Record<string, unknown>).availability, 'https://schema.org/InStock');
  assert.equal(pNode.nutrition, undefined);
  assert.ok(Array.isArray(pNode.additionalProperty));
  assert.equal(pNode.aggregateRating, undefined);
  assert.equal(pNode.review, undefined);

  const productWithReviews = buildProductDetailJsonLd({
    product: { ...sampleProduct, stock: 0 },
    reviews: [
      {
        id: 'rev-1',
        rating: 5,
        title: 'Fresh taste',
        content: 'Delivered cold on time.',
        customerName: 'Ama',
        createdAt: '2026-12-20T10:00:00Z',
      },
    ],
    averageRating: 5,
  });
  const pNodeReviewed = productWithReviews!['@graph'].find((node) => node['@type'] === 'Product') as Record<string, unknown>;
  assert.equal((pNodeReviewed.offers as Record<string, unknown>).availability, 'https://schema.org/OutOfStock');
  assert.equal((pNodeReviewed.aggregateRating as Record<string, unknown>).reviewCount, 1);

  assert.equal(buildProductDetailJsonLd({ product: null }), null);
  assert.equal(buildProductDetailJsonLd({ product: { ...sampleProduct, isActive: false } }), null);

  for (const graph of [
    buildMenuJsonLd([sampleProduct]),
    buildAboutJsonLd(),
    buildReviewsJsonLd([]),
  ]) {
    const serialized = JSON.stringify(graph);
    assert.doesNotMatch(serialized, /FAQPage/i);
  }

  const jsonLdComponent = readWorkspace('src/components/seo/JsonLd.tsx');
  assert.match(jsonLdComponent, /replace\(\/<\/g, '\\\\u003c'\)/);
  assert.match(jsonLdComponent, /x-nonce/);
});

test('AI crawler policy separates search discovery from model training cleanly', () => {
  assert.equal(resolveAiTrainingCrawlerPolicy(undefined), 'inherit');
  assert.equal(resolveAiTrainingCrawlerPolicy('ALLOW'), 'allow');
  assert.equal(resolveAiTrainingCrawlerPolicy('disallow'), 'disallow');

  const inheritRules = buildRobotsRules('inherit').rules;
  const ruleList = Array.isArray(inheritRules) ? inheritRules : [inheritRules];
  const agents = ruleList.map((r) => String(r.userAgent));

  for (const searchBot of ['Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', '*']) {
    const entry = ruleList.find((r) => r.userAgent === searchBot);
    assert.ok(entry, `Missing explicit rule for ${searchBot}`);
    const allowed = Array.isArray(entry.allow) ? entry.allow : [entry.allow];
    assert.ok(allowed.includes('/llms.txt'), `${searchBot} must be allowed to read /llms.txt`);
    const disallowed = Array.isArray(entry.disallow) ? entry.disallow : [entry.disallow];
    assert.ok(disallowed.includes('/admin/'), `${searchBot} must disallow /admin/`);
  }
  assert.ok(!agents.includes('GPTBot'), 'inherit mode should not add an unconfigured GPTBot rule');

  const disallowTrainingRules = buildRobotsRules('disallow').rules;
  const disallowList = Array.isArray(disallowTrainingRules) ? disallowTrainingRules : [disallowTrainingRules];
  const gptDisallow = disallowList.find((r) => r.userAgent === 'GPTBot');
  const oaiSearchStillAllowed = disallowList.find((r) => r.userAgent === 'OAI-SearchBot');
  assert.equal(gptDisallow?.disallow, '/');
  assert.ok(
    Array.isArray(oaiSearchStillAllowed?.allow) && oaiSearchStillAllowed.allow.includes('/'),
    'Blocking GPTBot must not block OAI-SearchBot'
  );

  const allowTrainingRules = buildRobotsRules('allow').rules;
  const allowList = Array.isArray(allowTrainingRules) ? allowTrainingRules : [allowTrainingRules];
  const gptAllow = allowList.find((r) => r.userAgent === 'GPTBot');
  assert.ok(Array.isArray(gptAllow?.allow) && gptAllow.allow.includes('/catalog/'));

  assert.ok(existsSync(resolve(process.cwd(), 'docs/AI_SEARCH_CRAWLER_POLICY.md')));
});

test('llms.txt, motion text crawlability, and grounded Contact FAQ schema stay synchronized', () => {
  const llmsSrc = readWorkspace('src/app/llms.txt/route.ts');
  assert.match(llmsSrc, /force-dynamic/);
  assert.match(llmsSrc, /getCachedActiveProducts/);
  assert.match(llmsSrc, /getCommerceConfig/);
  assert.match(llmsSrc, /text\/plain; charset=utf-8/);

  assert.ok(readWorkspace('src/proxy.ts').includes('llms\\\\.txt'));
  assert.match(readWorkspace('next.config.ts'), /llms\.txt/);

  // Ensure animated headings keep normal word spacing, avoid SSR opacity:0 traps, and use permitted ARIA structure
  const splitSrc = readWorkspace('src/components/motion/SplitText.tsx');
  assert.doesNotMatch(splitSrc, /\\u00A0/);
  assert.doesNotMatch(splitSrc, /opacity:\s*0/);
  assert.doesNotMatch(splitSrc, /aria-label=/);
  assert.match(splitSrc, /sr-only/);
  const blurSrc = readWorkspace('src/components/motion/BlurText.tsx');
  assert.doesNotMatch(blurSrc, /\\u00A0/);
  assert.doesNotMatch(blurSrc, /aria-label=/);
  assert.match(blurSrc, /sr-only/);

  const faqs = buildBrielleFaqs({
    products: [
      {
        name: 'THE FESTIVE BOX',
        price: 599,
        subtitle: '24 × 350ml Bottles',
        ingredients: ['Pineapple', 'Watermelon', 'Ginger'],
      },
    ],
    deliveryFeeGhs: 10,
    freeDeliveryThresholdGhs: 150,
  });

  assert.equal(faqs.length, 7);
  const faqText = JSON.stringify(faqs);
  assert.match(faqText, /MTN Mobile Money/);
  assert.match(faqText, /Cash on Delivery/);
  assert.match(faqText, /GH₵ 599/);
  assert.match(faqText, /GH₵ 10/);
  assert.match(faqText, /GH₵ 150/);
  assert.doesNotMatch(faqText, /Telecel|Paystack|4\.9|250,000/);

  const faqNode = buildFaqPageSchema(faqs);
  assert.equal(faqNode?.['@type'], 'FAQPage');
  assert.equal((faqNode?.mainEntity as unknown[]).length, 7);

  const contactGraph = buildContactJsonLd(faqs);
  const hasFaqNode = contactGraph['@graph'].some((node) => node['@type'] === 'FAQPage');
  assert.equal(hasFaqNode, true);

  const contactPageSrc = readWorkspace('src/app/contact/page.tsx');
  const contactViewSrc = readWorkspace('src/app/contact/view.tsx');
  assert.match(contactPageSrc, /buildBrielleFaqs/);
  assert.match(contactPageSrc, /buildContactJsonLd\(faqs\)/);
  assert.match(contactViewSrc, /id="faq"/);
  assert.match(contactViewSrc, /faq\.question/);
  assert.match(contactViewSrc, /faq\.answer/);
});

test('GA4 dataLayer stub queues native Arguments objects required by gtag.js', () => {
  const mockWindow: { dataLayer?: unknown[]; gtag?: Ga4CommandTarget } = {};
  const gtag = ensureGtagStub(mockWindow);
  assert.ok(gtag);
  gtag('config', 'G-3G75XCY22S', { send_page_view: false });

  assert.equal(mockWindow.dataLayer?.length, 1);
  const queued = mockWindow.dataLayer?.[0] as ArrayLike<unknown>;
  assert.equal(Array.isArray(queued), false);
  assert.equal(Object.prototype.toString.call(queued), '[object Arguments]');
  assert.equal(queued[0], 'config');
  assert.equal(queued[1], 'G-3G75XCY22S');

  const consentSrc = readWorkspace('src/components/analytics/GoogleAnalyticsConsent.tsx');
  assert.match(consentSrc, /ensureGtagStub/);
  assert.doesNotMatch(consentSrc, /dataLayer\??\.push\(args\)/);
});
