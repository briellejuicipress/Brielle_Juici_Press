import { NextResponse } from 'next/server';
import { getCommerceConfig } from '@/lib/commerce/config';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { getCachedPublishedArticles } from '@/lib/seo/editorial';
import {
  SITE_INFO,
  buildAbsoluteUrl,
  buildBrielleFaqs,
  resolveSiteUrl,
} from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [products, commerceConfig, publishedArticles] = await Promise.all([
    getCachedActiveProducts(),
    getCommerceConfig(),
    getCachedPublishedArticles(),
  ]);

  const siteUrl = resolveSiteUrl();
  const deliveryFee = commerceConfig?.deliveryFee ?? 10;
  const freeThreshold = commerceConfig?.freeDeliveryThreshold ?? 150;
  const faqs = buildBrielleFaqs({
    products,
    deliveryFeeGhs: deliveryFee,
    freeDeliveryThresholdGhs: freeThreshold,
  });

  const productLines =
    products.length > 0
      ? products.map((product) => {
          const url = buildAbsoluteUrl(`/catalog/${product.slug}`);
          const availability = product.stock > 0 ? 'In Stock' : 'Out of Stock';
          const priceFormatted = `GH₵ ${Number(product.price).toLocaleString('en-GH')}`;
          const details = [
            product.subtitle ? `Pack: ${product.subtitle}` : null,
            `Category: ${product.category}`,
            `Availability: ${availability}`,
            product.ingredients.length > 0
              ? `Ingredients: ${product.ingredients.join(', ')}`
              : null,
          ]
            .filter(Boolean)
            .join(' | ');
          const description = product.description?.trim()
            ? ` ${product.description.trim()}`
            : '';
          return `- [${product.name}](${url}): ${priceFormatted} (${details}).${description}`;
        })
      : ['- No active catalog packages are currently published.'];

  const faqLines = faqs.flatMap((entry) => [
    `### ${entry.question}`,
    entry.answer,
    '',
  ]);

  const content = [
    `# ${SITE_INFO.brandName}`,
    '',
    `> ${SITE_INFO.defaultDescription}`,
    '',
    '## Brand & Store Information',
    `- Official Website: ${siteUrl}`,
    `- Location: ${SITE_INFO.address.streetAddress}, ${SITE_INFO.address.city}, ${SITE_INFO.address.region}, ${SITE_INFO.address.country}`,
    `- Opening Hours: ${SITE_INFO.hoursDisplay}`,
    `- Phone / WhatsApp: 0593953835 / 0248021918 (+${SITE_INFO.whatsapp})`,
    `- Customer Support Email: ${SITE_INFO.email}`,
    `- Currency: ${SITE_INFO.currency} (Ghanaian Cedi)`,
    '',
    '## Public Navigation',
    `- [Home](${buildAbsoluteUrl('/')}): Storefront overview, cold-pressed juice promise, and featured packages.`,
    `- [Menu](${buildAbsoluteUrl('/menu')}): Full interactive cold-pressed juice catalog with category filtering and search.`,
    `- [Catalog](${buildAbsoluteUrl('/catalog')}): Server-rendered index of active cold-pressed juice packages.`,
    `- [About Us](${buildAbsoluteUrl('/about')}): Brand story, hydraulic cold-press craft, and Accra sourcing principles.`,
    `- [Reviews](${buildAbsoluteUrl('/reviews')}): Verified customer feedback.`,
    `- [Contact & FAQ](${buildAbsoluteUrl('/contact')}): Accra pressery address, hours, inquiry form, and frequently asked questions.`,
    `- [Bulk Orders](${buildAbsoluteUrl('/order')}): Custom wholesale and event bulk juice ordering.`,
    ...(publishedArticles.length > 0
      ? [
          `- [Journal & Guides](${buildAbsoluteUrl('/journal')}): Approved product, ingredient, delivery, and cold-storage articles.`,
        ]
      : []),
    `- [Sitemap](${buildAbsoluteUrl('/sitemap.xml')}): Machine-readable XML URL index.`,
    '',
    '## Active Catalog Packages',
    ...productLines,
    '',
    '## Ordering, Delivery & Payments',
    `- Standard Accra Delivery Fee: GH₵ ${deliveryFee}`,
    `- Free Delivery Threshold: Orders above GH₵ ${freeThreshold}`,
    '- Accepted Payment Methods: MTN Mobile Money (MoMo direct handset approval prompt) and Cash on Delivery for eligible orders.',
    `- Operating Hours: ${SITE_INFO.hoursDisplay}`,
    '',
    '## Frequently Asked Questions',
    ...faqLines,
    ...(publishedArticles.length > 0
      ? [
          '## Editorial & Product Guides',
          ...publishedArticles.map(
            (article) =>
              `- [${article.title}](${buildAbsoluteUrl(`/journal/${article.slug}`)}): ${article.metaDescription}`
          ),
        ]
      : []),
  ]
    .join('\n')
    .trimEnd()
    .concat('\n');

  return new NextResponse(content, {
    status: 200,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
    },
  });
}
