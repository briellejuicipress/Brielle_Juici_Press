import type { CatalogProduct, CatalogProductVariantRecord } from '@/lib/commerce/types';
import {
  type EditorialArticleRecord,
  CONTENT_CATEGORY_MAP,
} from './content-strategy.ts';
import {
  type BrielleFaqItem,
  SITE_INFO,
  buildAbsoluteUrl,
  resolveSiteUrl,
  resolveVerifiedSocialUrls,
} from './site-config.ts';

export interface BreadcrumbEntry {
  name: string;
  path: string;
}

export interface ProductReviewSchemaInput {
  id: string;
  rating: number;
  title: string | null;
  content: string;
  customerName: string;
  createdAt: string;
}

export type JsonLdNode = Record<string, unknown>;

export interface JsonLdGraph {
  '@context': 'https://schema.org';
  '@graph': JsonLdNode[];
}

export function buildOrganizationSchema(): JsonLdNode {
  const siteUrl = resolveSiteUrl();
  const socialUrls = resolveVerifiedSocialUrls();

  return {
    '@type': 'Organization',
    '@id': buildAbsoluteUrl('/#organization'),
    name: SITE_INFO.brandName,
    url: siteUrl,
    description: SITE_INFO.defaultDescription,
    logo: {
      '@type': 'ImageObject',
      url: buildAbsoluteUrl(SITE_INFO.logoPath),
      width: 512,
      height: 512,
    },
    email: SITE_INFO.email,
    telephone: SITE_INFO.phones[0],
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'customer service',
        telephone: SITE_INFO.phones[0],
        email: SITE_INFO.email,
        areaServed: 'GH',
        availableLanguage: ['English'],
        url: buildAbsoluteUrl('/contact'),
      },
    ],
    ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
  };
}

export function buildWebsiteSchema(): JsonLdNode {
  const siteUrl = resolveSiteUrl();

  return {
    '@type': 'WebSite',
    '@id': buildAbsoluteUrl('/#website'),
    name: SITE_INFO.brandName,
    url: siteUrl,
    inLanguage: 'en-GH',
    publisher: {
      '@id': buildAbsoluteUrl('/#organization'),
    },
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${siteUrl}/menu?search={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildStoreSchema(): JsonLdNode {
  const siteUrl = resolveSiteUrl();

  return {
    '@type': 'Store',
    '@id': buildAbsoluteUrl('/#store'),
    name: SITE_INFO.brandName,
    description:
      'Cold-pressed fruit juice pressery and online delivery store offering 100% pure cold-pressed juices and festive gift packages across Accra, Ghana.',
    url: siteUrl,
    image: buildAbsoluteUrl(SITE_INFO.defaultOgImagePath),
    logo: buildAbsoluteUrl(SITE_INFO.logoPath),
    telephone: SITE_INFO.phones[0],
    email: SITE_INFO.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: SITE_INFO.address.streetAddress,
      addressLocality: SITE_INFO.address.city,
      addressRegion: SITE_INFO.address.region,
      addressCountry: SITE_INFO.address.countryCode,
    },
    areaServed: [
      { '@type': 'City', name: 'Accra' },
      { '@type': 'AdministrativeArea', name: 'Greater Accra' },
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: '08:00',
        closes: '20:00',
      },
    ],
    currenciesAccepted: SITE_INFO.currency,
    paymentAccepted: 'MTN Mobile Money, Cash',
    parentOrganization: {
      '@id': buildAbsoluteUrl('/#organization'),
    },
  };
}

export function buildBreadcrumbSchema(items: BreadcrumbEntry[]): JsonLdNode {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((entry, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: entry.name,
      item: buildAbsoluteUrl(entry.path),
    })),
  };
}

export function buildProductListSchema(
  products: CatalogProduct[],
  listPath: string,
  listName: string
): JsonLdNode | null {
  const active = products.filter((item) => item.isActive && item.slug);
  if (active.length === 0) return null;

  return {
    '@type': 'ItemList',
    '@id': buildAbsoluteUrl(`${listPath}#itemlist`),
    name: listName,
    numberOfItems: active.length,
    itemListElement: active.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      url: buildAbsoluteUrl(`/catalog/${product.slug}`),
      name: product.name,
    })),
  };
}

export interface BuildProductSchemaOptions {
  product: CatalogProduct | null;
  sku?: string | null;
  variants?: CatalogProductVariantRecord[];
  reviews?: ProductReviewSchemaInput[];
  averageRating?: number | null;
}

export function buildProductSchema({
  product,
  sku,
  variants,
  reviews,
  averageRating,
}: BuildProductSchemaOptions): JsonLdNode | null {
  if (!product || !product.isActive) return null;

  const productUrl = buildAbsoluteUrl(`/catalog/${product.slug}`);
  const imageUrl =
    product.image && product.image.trim().length > 0
      ? buildAbsoluteUrl(product.image)
      : buildAbsoluteUrl(SITE_INFO.defaultOgImagePath);

  const availability =
    product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock';

  const variantLabels = (variants ?? [])
    .map((v) => v.label || (v.sizeMl > 0 ? `${v.sizeMl}ml` : ''))
    .filter(Boolean);

  const verifiedReviews = (reviews ?? []).filter((r) => r.rating > 0 && r.content.trim().length > 0);
  const hasVerifiedRating =
    verifiedReviews.length > 0 && typeof averageRating === 'number' && averageRating > 0;

  return {
    '@type': 'Product',
    '@id': `${productUrl}#product`,
    name: product.name,
    description:
      product.description?.trim() ||
      product.subtitle ||
      `${product.name} — 100% cold-pressed fruit beverage by ${SITE_INFO.brandName}.`,
    url: productUrl,
    image: [imageUrl],
    ...(sku && sku.trim().length > 0 ? { sku: sku.trim() } : {}),
    category: product.category,
    brand: {
      '@type': 'Brand',
      name: SITE_INFO.brandName,
    },
    ...(variantLabels.length > 0 ? { size: variantLabels.join(', ') } : {}),
    ...(product.nutrition.calories > 0
      ? {
          additionalProperty: [
            {
              '@type': 'PropertyValue',
              name: 'Calories',
              value: `${product.nutrition.calories} kcal`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Carbohydrates',
              value: `${product.nutrition.carbs} g`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Protein',
              value: `${product.nutrition.protein} g`,
            },
            {
              '@type': 'PropertyValue',
              name: 'Fat',
              value: `${product.nutrition.fat} g`,
            },
          ],
        }
      : {}),
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: SITE_INFO.currency,
      price: product.price.toFixed(2),
      availability,
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@id': buildAbsoluteUrl('/#organization'),
      },
    },
    ...(hasVerifiedRating
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number(averageRating.toFixed(1)),
            reviewCount: verifiedReviews.length,
            bestRating: 5,
            worstRating: 1,
          },
          review: verifiedReviews.slice(0, 10).map((entry) => ({
            '@type': 'Review',
            author: {
              '@type': 'Person',
              name: entry.customerName,
            },
            datePublished: entry.createdAt,
            ...(entry.title ? { name: entry.title } : {}),
            reviewBody: entry.content,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: entry.rating,
              bestRating: 5,
              worstRating: 1,
            },
          })),
        }
      : {}),
  };
}

export function buildHomeJsonLd(products: CatalogProduct[]): JsonLdGraph {
  const graph: JsonLdNode[] = [
    buildOrganizationSchema(),
    buildWebsiteSchema(),
    buildStoreSchema(),
  ];

  const featuredList = buildProductListSchema(
    products.slice(0, 4),
    '/',
    'Featured BRIELLE JUICI PRESS Products'
  );
  if (featuredList) graph.push(featuredList);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildMenuJsonLd(products: CatalogProduct[]): JsonLdGraph {
  const graph: JsonLdNode[] = [
    buildOrganizationSchema(),
    {
      '@type': 'CollectionPage',
      '@id': buildAbsoluteUrl('/menu#webpage'),
      url: buildAbsoluteUrl('/menu'),
      name: `Menu & Christmas Festive Packages | ${SITE_INFO.brandName}`,
      isPartOf: { '@id': buildAbsoluteUrl('/#website') },
    },
    buildBreadcrumbSchema([
      { name: 'Home', path: '/' },
      { name: 'Menu', path: '/menu' },
    ]),
  ];

  const list = buildProductListSchema(products, '/menu', 'BRIELLE JUICI PRESS Full Catalog');
  if (list) graph.push(list);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

export function buildProductDetailJsonLd(options: BuildProductSchemaOptions): JsonLdGraph | null {
  const productNode = buildProductSchema(options);
  if (!productNode || !options.product) return null;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      productNode,
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Menu', path: '/menu' },
        { name: options.product.name, path: `/catalog/${options.product.slug}` },
      ]),
    ],
  };
}

export function buildAboutJsonLd(): JsonLdGraph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      {
        '@type': 'AboutPage',
        '@id': buildAbsoluteUrl('/about#webpage'),
        url: buildAbsoluteUrl('/about'),
        name: `About Us & Cold-Press Craft | ${SITE_INFO.brandName}`,
        about: { '@id': buildAbsoluteUrl('/#organization') },
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'About Us', path: '/about' },
      ]),
    ],
  };
}

export function buildFaqPageSchema(faqs: BrielleFaqItem[]): JsonLdNode | null {
  if (!faqs || faqs.length === 0) return null;

  return {
    '@type': 'FAQPage',
    '@id': buildAbsoluteUrl('/contact#faq'),
    url: buildAbsoluteUrl('/contact'),
    name: `Frequently Asked Questions | ${SITE_INFO.brandName}`,
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildContactJsonLd(faqs: BrielleFaqItem[] = []): JsonLdGraph {
  const faqSchema = buildFaqPageSchema(faqs);

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      buildStoreSchema(),
      {
        '@type': 'ContactPage',
        '@id': buildAbsoluteUrl('/contact#webpage'),
        url: buildAbsoluteUrl('/contact'),
        name: `Contact Us & Accra Pressery Location | ${SITE_INFO.brandName}`,
        mainEntity: { '@id': buildAbsoluteUrl('/#store') },
      },
      ...(faqSchema ? [faqSchema] : []),
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Contact', path: '/contact' },
      ]),
    ],
  };
}

export function buildReviewsJsonLd(
  reviews: ProductReviewSchemaInput[]
): JsonLdGraph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      {
        '@type': 'CollectionPage',
        '@id': buildAbsoluteUrl('/reviews#webpage'),
        url: buildAbsoluteUrl('/reviews'),
        name: `Customer Reviews & Verified Feedback | ${SITE_INFO.brandName}`,
        about: { '@id': buildAbsoluteUrl('/#organization') },
        ...(reviews.length > 0
          ? {
              mainEntity: reviews.slice(0, 10).map((entry) => ({
                '@type': 'Review',
                itemReviewed: { '@id': buildAbsoluteUrl('/#organization') },
                author: { '@type': 'Person', name: entry.customerName },
                datePublished: entry.createdAt,
                ...(entry.title ? { name: entry.title } : {}),
                reviewBody: entry.content,
                reviewRating: {
                  '@type': 'Rating',
                  ratingValue: entry.rating,
                  bestRating: 5,
                  worstRating: 1,
                },
              })),
            }
          : {}),
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Reviews', path: '/reviews' },
      ]),
    ],
  };
}

export function buildOrderJsonLd(): JsonLdGraph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      {
        '@type': 'WebPage',
        '@id': buildAbsoluteUrl('/order#webpage'),
        url: buildAbsoluteUrl('/order'),
        name: `Wholesale & Bulk Custom Juice Orders | ${SITE_INFO.brandName}`,
        isPartOf: { '@id': buildAbsoluteUrl('/#website') },
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Bulk Orders', path: '/order' },
      ]),
    ],
  };
}

export function buildJournalIndexJsonLd(articles: EditorialArticleRecord[]): JsonLdGraph {
  const published = articles.filter((a) => a.status === 'published' && Boolean(a.publishedAt));

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      {
        '@type': 'CollectionPage',
        '@id': buildAbsoluteUrl('/journal#webpage'),
        url: buildAbsoluteUrl('/journal'),
        name: `Brielle Juice Journal & Guides | ${SITE_INFO.brandName}`,
        description:
          'Educational cold-pressed juice guides, product comparisons, storage tips, and customer ordering help from BRIELLE JUICI PRESS in Accra.',
        publisher: { '@id': buildAbsoluteUrl('/#organization') },
        ...(published.length > 0
          ? {
              mainEntity: {
                '@type': 'ItemList',
                numberOfItems: published.length,
                itemListElement: published.map((article, index) => ({
                  '@type': 'ListItem',
                  position: index + 1,
                  name: article.title,
                  url: buildAbsoluteUrl(`/journal/${article.slug}`),
                })),
              },
            }
          : {}),
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Journal', path: '/journal' },
      ]),
    ],
  };
}

export function buildArticleDetailJsonLd(
  article: EditorialArticleRecord | null,
  relatedProducts: CatalogProduct[] = []
): JsonLdGraph | null {
  if (!article || article.status !== 'published' || !article.publishedAt) {
    return null;
  }

  const canonical = article.canonicalUrl?.trim()
    ? buildAbsoluteUrl(article.canonicalUrl)
    : buildAbsoluteUrl(`/journal/${article.slug}`);
  const imageUrl = article.featuredImageUrl
    ? buildAbsoluteUrl(article.featuredImageUrl)
    : buildAbsoluteUrl(SITE_INFO.defaultOgImagePath);
  const categoryLabel = CONTENT_CATEGORY_MAP[article.category]?.label ?? article.category;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildOrganizationSchema(),
      {
        '@type': 'Article',
        '@id': `${canonical}#article`,
        headline: article.title,
        description: article.metaDescription,
        inLanguage: 'en-GH',
        articleSection: categoryLabel,
        ...(article.targetKeyword ? { keywords: article.targetKeyword } : {}),
        image: [imageUrl],
        datePublished: article.publishedAt,
        dateModified: article.updatedAt || article.publishedAt,
        author: {
          '@type': 'Organization',
          name: article.authorName || SITE_INFO.brandName,
        },
        publisher: {
          '@id': buildAbsoluteUrl('/#organization'),
        },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': canonical,
        },
        ...(relatedProducts.length > 0
          ? {
              mentions: relatedProducts.map((product) => ({
                '@type': 'Product',
                name: product.name,
                url: buildAbsoluteUrl(`/catalog/${product.slug}`),
              })),
            }
          : {}),
      },
      buildBreadcrumbSchema([
        { name: 'Home', path: '/' },
        { name: 'Journal', path: '/journal' },
        { name: article.title, path: `/journal/${article.slug}` },
      ]),
    ],
  };
}
