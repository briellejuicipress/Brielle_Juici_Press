import type { Metadata, MetadataRoute } from 'next';
import type { CatalogProduct } from '@/lib/commerce/types';
import {
  type EditorialArticleRecord,
  CONTENT_CATEGORY_MAP,
  isValidEditorialSlug,
} from './content-strategy.ts';

export const DEFAULT_PRODUCTION_SITE_URL = 'https://briellejuicipress.com';

function normalizeOrigin(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

/**
 * Resolves the canonical public origin for metadataBase, canonical URLs, robots.txt, and sitemap.xml.
 */
export function resolveSiteUrl(): string {
  return (
    normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL) ??
    normalizeOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ??
    normalizeOrigin(process.env.VERCEL_URL) ??
    DEFAULT_PRODUCTION_SITE_URL
  );
}

/**
 * Converts a root-relative path or URL into an absolute canonical URL.
 */
export function buildAbsoluteUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${resolveSiteUrl()}${normalizedPath}`;
}

export function resolveVerifiedSocialUrls(): string[] {
  const raw = process.env.NEXT_PUBLIC_SOCIAL_PROFILES?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\//i.test(entry));
}

export const SITE_INFO = {
  brandName: 'BRIELLE JUICI PRESS',
  shortName: 'BRIELLE',
  tagline: 'Pure. Fresh. Powerful.',
  defaultTitle: 'BRIELLE JUICI PRESS | 100% Cold-Pressed Fruit Juice in Accra, Ghana',
  defaultDescription:
    'Pure. Fresh. Powerful. 100% cold-pressed fruit juices and curated festive boxes in Accra, Ghana. Zero added sugar, zero added water, cold-chain delivered.',
  locale: 'en_GH',
  currency: 'GHS',
  defaultOgImagePath: '/opengraph-image',
  logoPath: '/logo.png',
  address: {
    streetAddress: 'Janelle Apartment, Adjei-Kojo',
    city: 'Accra',
    region: 'Greater Accra',
    country: 'Ghana',
    countryCode: 'GH',
  },
  email: 'orders@briellejuicipress.com',
  phones: ['+233593953835', '+233248021918'],
  whatsapp: '233593953835',
  hoursDisplay: 'Monday - Sunday 8:00am - 8:00pm',
} as const;

export const INDEXABLE_ROBOTS: NonNullable<Metadata['robots']> = {
  index: true,
  follow: true,
  googleBot: {
    index: true,
    follow: true,
    'max-image-preview': 'large',
    'max-snippet': -1,
    'max-video-preview': -1,
  },
};

export const NOINDEX_ROBOTS: NonNullable<Metadata['robots']> = {
  index: false,
  follow: false,
  nocache: true,
  googleBot: {
    index: false,
    follow: false,
    noimageindex: true,
    'max-snippet': 0,
  },
};

export type AiTrainingCrawlerPolicy = 'inherit' | 'allow' | 'disallow';

export const PUBLIC_CRAWL_ALLOW_PATHS = [
  '/',
  '/menu',
  '/catalog',
  '/catalog/',
  '/journal',
  '/journal/',
  '/about',
  '/reviews',
  '/contact',
  '/order',
  '/privacy-policy',
  '/terms-of-service',
  '/llms.txt',
];

export const PRIVATE_CRAWL_DISALLOW_PATHS = [
  '/admin/',
  '/api/',
  '/account',
  '/checkout',
  '/orders',
  '/login',
  '/auth/',
];

export function resolveAiTrainingCrawlerPolicy(
  value: string | undefined = process.env.AI_TRAINING_CRAWLERS
): AiTrainingCrawlerPolicy {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'allow' || normalized === 'disallow') {
    return normalized;
  }
  return 'inherit';
}

export function buildRobotsRules(
  trainingPolicy: AiTrainingCrawlerPolicy = resolveAiTrainingCrawlerPolicy()
): MetadataRoute.Robots {
  const siteUrl = resolveSiteUrl();

  const rules: MetadataRoute.Robots['rules'] = [
    {
      userAgent: 'Googlebot',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    },
    {
      userAgent: 'Bingbot',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    },
    {
      // ChatGPT Search discovery crawler (distinct from GPTBot model training)
      userAgent: 'OAI-SearchBot',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    },
    {
      // User-initiated live browsing from ChatGPT
      userAgent: 'ChatGPT-User',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    },
    {
      userAgent: 'PerplexityBot',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    },
  ];

  // Leave model-training permissions strictly under owner configuration rather than
  // making an unapproved opt-in or opt-out decision on their behalf.
  if (trainingPolicy === 'allow') {
    rules.push({
      userAgent: 'GPTBot',
      allow: PUBLIC_CRAWL_ALLOW_PATHS,
      disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
    });
  } else if (trainingPolicy === 'disallow') {
    rules.push({
      userAgent: 'GPTBot',
      disallow: '/',
    });
  }

  rules.push({
    userAgent: '*',
    allow: PUBLIC_CRAWL_ALLOW_PATHS,
    disallow: PRIVATE_CRAWL_DISALLOW_PATHS,
  });

  return {
    rules,
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

export interface BrielleFaqItem {
  question: string;
  answer: string;
}

export interface BrielleFaqInput {
  products?: Array<{
    name: string;
    price: number;
    subtitle?: string | null;
    ingredients?: string[] | null;
  }>;
  deliveryFeeGhs?: number | null;
  freeDeliveryThresholdGhs?: number | null;
}

export function buildBrielleFaqs(input: BrielleFaqInput = {}): BrielleFaqItem[] {
  const products = input.products ?? [];
  const deliveryFee =
    typeof input.deliveryFeeGhs === 'number' && Number.isFinite(input.deliveryFeeGhs)
      ? input.deliveryFeeGhs
      : 10;
  const freeThreshold =
    typeof input.freeDeliveryThresholdGhs === 'number' &&
    Number.isFinite(input.freeDeliveryThresholdGhs)
      ? input.freeDeliveryThresholdGhs
      : 150;

  const packageSummary =
    products.length > 0
      ? `BRIELLE JUICI PRESS currently offers ${products.length} cold-pressed fruit juice package${
          products.length === 1 ? '' : 's'
        }: ${products
          .map((item) => {
            const formattedPrice = `GH₵ ${Number(item.price).toLocaleString('en-GH')}`;
            return item.subtitle
              ? `${item.name} (${formattedPrice}, ${item.subtitle})`
              : `${item.name} (${formattedPrice})`;
          })
          .join('; ')}.`
      : 'BRIELLE JUICI PRESS offers 100% cold-pressed fruit juice packages listed on our Menu and Catalog pages.';

  const uniqueIngredients = Array.from(
    new Set(
      products.flatMap((item) =>
        Array.isArray(item.ingredients)
          ? item.ingredients.map((entry) => entry.trim()).filter(Boolean)
          : []
      )
    )
  );

  const ingredientsAnswer =
    uniqueIngredients.length > 0
      ? `All BRIELLE JUICI PRESS juices are 100% cold-pressed fruit juices with no added sugar and no added water. Verified ingredients across active catalog packages include ${uniqueIngredients.join(', ')}. Full details are listed on each product page.`
      : 'All BRIELLE JUICI PRESS juices are 100% cold-pressed fruit juices with no added sugar and no added water. Ingredient details for each package are published on its product page in the catalog.';

  return [
    {
      question: 'What is BRIELLE JUICI PRESS?',
      answer: `${SITE_INFO.brandName} is a Ghanaian cold-pressed fruit juice brand based in ${SITE_INFO.address.city}, ${SITE_INFO.address.country}, producing 100% cold-pressed fruit juices with no added sugar and no added water.`,
    },
    {
      question: 'What types of juices and packages does BRIELLE sell?',
      answer: packageSummary,
    },
    {
      question: 'What ingredients are used in BRIELLE JUICI PRESS products?',
      answer: ingredientsAnswer,
    },
    {
      question: 'How can I order from BRIELLE JUICI PRESS?',
      answer:
        'You can browse packages on the Menu or Catalog pages, add items to your cart, and complete checkout online, or submit a bulk custom order request on the Bulk Orders page. Customer support is also reachable by phone or WhatsApp on 0593953835.',
    },
    {
      question: 'Does BRIELLE offer juice delivery and where does it deliver?',
      answer: `Yes. ${SITE_INFO.brandName} dispatches orders in ${SITE_INFO.address.city}, ${SITE_INFO.address.country} daily (${SITE_INFO.hoursDisplay}). Standard delivery is GH₵ ${deliveryFee}, and qualifying orders above GH₵ ${freeThreshold} receive free delivery.`,
    },
    {
      question: 'What payment methods are accepted at checkout?',
      answer:
        'BRIELLE JUICI PRESS supports direct MTN Mobile Money (MoMo) payment requests approved on your phone and Cash on Delivery for eligible orders.',
    },
    {
      question: 'Where is BRIELLE JUICI PRESS located and how can I contact support?',
      answer: `${SITE_INFO.brandName} operates at ${SITE_INFO.address.streetAddress}, ${SITE_INFO.address.city}, ${SITE_INFO.address.country}, open ${SITE_INFO.hoursDisplay}. Reach us at ${SITE_INFO.email} or call 0593953835 / 0248021918.`,
    },
  ];
}

export const PUBLIC_SITEMAP_ROUTES = [
  { path: '/', changeFrequency: 'daily' as const, priority: 1.0 },
  { path: '/menu', changeFrequency: 'daily' as const, priority: 0.9 },
  { path: '/about', changeFrequency: 'monthly' as const, priority: 0.7 },
  { path: '/reviews', changeFrequency: 'daily' as const, priority: 0.7 },
  { path: '/contact', changeFrequency: 'monthly' as const, priority: 0.7 },
  { path: '/order', changeFrequency: 'weekly' as const, priority: 0.8 },
  { path: '/privacy-policy', changeFrequency: 'monthly' as const, priority: 0.4 },
  { path: '/terms-of-service', changeFrequency: 'monthly' as const, priority: 0.4 },
] as const;

export interface BuildPageMetadataOptions {
  title: string;
  description: string;
  canonicalPath: string;
  keywords?: string[];
  imagePath?: string;
  imageAlt?: string;
  noIndex?: boolean;
  type?: 'website' | 'article';
  absoluteTitle?: boolean;
}

/**
 * Generates consistent route-level metadata with canonical URLs, OpenGraph, Twitter cards, and robots directives.
 */
function resolveBrandedTitle(
  rawTitle: string,
  absoluteTitle = false
): { title: Metadata['title']; fullTitle: string } {
  const alreadyBranded = rawTitle.includes(SITE_INFO.brandName);
  const fullTitle = alreadyBranded ? rawTitle : `${rawTitle} | ${SITE_INFO.brandName}`;
  return {
    title: absoluteTitle || alreadyBranded ? { absolute: rawTitle } : rawTitle,
    fullTitle,
  };
}

export function buildPageMetadata({
  title,
  description,
  canonicalPath,
  keywords,
  imagePath = SITE_INFO.defaultOgImagePath,
  imageAlt = `${SITE_INFO.brandName} — ${SITE_INFO.tagline}`,
  noIndex = false,
  type = 'website',
  absoluteTitle = false,
}: BuildPageMetadataOptions): Metadata {
  const normalizedCanonical = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
  const { title: metadataTitle, fullTitle } = resolveBrandedTitle(title, absoluteTitle);

  return {
    title: metadataTitle,
    description,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    alternates: {
      canonical: normalizedCanonical,
    },
    robots: noIndex ? NOINDEX_ROBOTS : INDEXABLE_ROBOTS,
    openGraph: {
      title: fullTitle,
      description,
      url: normalizedCanonical,
      siteName: SITE_INFO.brandName,
      locale: SITE_INFO.locale,
      type,
      images: [
        {
          url: imagePath,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description,
      images: [imagePath],
    },
  };
}

/**
 * Generates metadata for private, authenticated, transactional, or admin routes (noindex/nofollow).
 */
export function buildNoIndexMetadata(title: string, description?: string): Metadata {
  return {
    title,
    description: description ?? `${SITE_INFO.brandName} private workspace.`,
    robots: NOINDEX_ROBOTS,
  };
}

function formatGhsMetaPrice(price: number): string {
  return `GH₵ ${price.toLocaleString('en-US', {
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/i;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Validates product route slugs so malformed paths fail closed with noindex metadata.
 */
export function isValidProductSlug(rawSlug: string): boolean {
  const trimmed = rawSlug.trim();
  if (!trimmed || trimmed.length > 120) return false;
  return SLUG_REGEX.test(trimmed) || UUID_REGEX.test(trimmed);
}

/**
 * Generates dynamic product page metadata backed strictly by live catalog fields.
 */
export function buildProductMetadata(product: CatalogProduct | null, slug: string): Metadata {
  if (!isValidProductSlug(slug) || !product || !product.isActive) {
    const safeCanonical = isValidProductSlug(slug) ? `/catalog/${slug.trim()}` : '/menu';
    return buildPageMetadata({
      title: 'Product Not Found',
      description: `Browse live 100% cold-pressed fruit juices and festive boxes from ${SITE_INFO.brandName} in Accra, Ghana.`,
      canonicalPath: safeCanonical,
      noIndex: true,
    });
  }

  const subtitlePart = product.subtitle ? ` (${product.subtitle})` : '';
  const priceText = formatGhsMetaPrice(product.price);
  const isOutOfStock = product.stock <= 0;
  const availabilitySummary = isOutOfStock
    ? 'Currently out of stock'
    : product.stock <= 10
      ? `In stock (${product.stock} remaining)`
      : 'In stock';

  const title = isOutOfStock
    ? `${product.name}${subtitlePart} — Out of Stock · ${priceText}`
    : `${product.name}${subtitlePart} — ${priceText}`;

  const rawBody = product.description?.trim()
    ? product.description.trim()
    : `100% cold-pressed fruit beverage with zero added sugar or water by ${SITE_INFO.brandName}.`;
  const ingredientTail =
    product.ingredients.length > 0 ? ` Ingredients: ${product.ingredients.join(', ')}.` : '';
  const fullDescription = `${availabilitySummary} · ${priceText} ${SITE_INFO.currency}. ${rawBody}${ingredientTail}`;

  const imagePath = product.image && product.image.trim().length > 0 ? product.image : SITE_INFO.defaultOgImagePath;
  const metadata = buildPageMetadata({
    title,
    description: fullDescription.slice(0, 160),
    canonicalPath: `/catalog/${product.slug}`,
    keywords: [
      product.name,
      product.category,
      '100% cold-pressed juice',
      'fresh fruit juice',
      'natural juice beverages',
      'cold-pressed juice Accra Ghana',
      SITE_INFO.brandName,
      ...product.ingredients,
    ],
    imagePath,
    imageAlt: `${product.name}${subtitlePart} — 100% cold-pressed beverage by ${SITE_INFO.brandName}`,
  });

  return {
    ...metadata,
    other: {
      'product:price:amount': product.price.toFixed(2),
      'product:price:currency': SITE_INFO.currency,
      'product:availability': isOutOfStock ? 'out of stock' : 'in stock',
    },
  };
}

/**
 * Generates Next.js Metadata for an approved & published editorial guide under /journal/[slug].
 * Unpublished drafts, archived posts, and invalid slugs fail closed with noindex metadata.
 */
export function buildArticleMetadata(
  article: EditorialArticleRecord | null,
  slug: string
): Metadata {
  if (
    !isValidEditorialSlug(slug) ||
    !article ||
    article.status !== 'published' ||
    !article.publishedAt
  ) {
    const safePath = isValidEditorialSlug(slug) ? `/journal/${slug.trim().toLowerCase()}` : '/journal';
    return buildPageMetadata({
      title: 'Article Not Found',
      description: `Read approved cold-pressed juice guides and store updates from ${SITE_INFO.brandName} in Accra, Ghana.`,
      canonicalPath: safePath,
      noIndex: true,
    });
  }

  const categoryMeta = CONTENT_CATEGORY_MAP[article.category];
  const canonicalPath = article.canonicalUrl?.trim() || `/journal/${article.slug}`;
  const { title: metadataTitle, fullTitle } = resolveBrandedTitle(article.seoTitle);
  const imagePath = article.featuredImageUrl ?? SITE_INFO.defaultOgImagePath;
  const imageAlt = article.featuredImageAlt || article.title;

  return {
    title: metadataTitle,
    description: article.metaDescription,
    keywords: [
      article.targetKeyword,
      categoryMeta.label,
      SITE_INFO.brandName,
      'cold-pressed fruit juice Accra',
    ].filter(Boolean),
    authors: [{ name: article.authorName }],
    publisher: article.publisherName,
    alternates: {
      canonical: canonicalPath,
    },
    robots: INDEXABLE_ROBOTS,
    openGraph: {
      title: fullTitle,
      description: article.metaDescription,
      url: canonicalPath,
      siteName: SITE_INFO.brandName,
      locale: SITE_INFO.locale,
      type: 'article',
      publishedTime: article.publishedAt,
      modifiedTime: article.updatedAt,
      authors: [article.authorName],
      images: [
        {
          url: imagePath,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: article.metaDescription,
      images: [imagePath],
    },
  };
}
