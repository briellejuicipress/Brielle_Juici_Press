import type { MetadataRoute } from 'next';
import { listPublishedCustomPagesForSitemap } from '@/lib/experience/server';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { getCachedPublishedArticles } from '@/lib/seo/editorial';
import { buildAbsoluteUrl, PUBLIC_SITEMAP_ROUTES } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, articles, customPages] = await Promise.all([
    getCachedActiveProducts(),
    getCachedPublishedArticles(),
    listPublishedCustomPagesForSitemap(),
  ]);
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = PUBLIC_SITEMAP_ROUTES.map((route) => ({
    url: buildAbsoluteUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const seenSlugs = new Set<string>();
  const productEntries: MetadataRoute.Sitemap = [];

  for (const product of products) {
    if (!product.isActive || !product.slug || seenSlugs.has(product.slug)) continue;
    seenSlugs.add(product.slug);

    const imageUrl =
      product.image && product.image.trim().length > 0 ? buildAbsoluteUrl(product.image) : undefined;

    productEntries.push({
      url: buildAbsoluteUrl(`/catalog/${product.slug}`),
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.85,
      ...(imageUrl ? { images: [imageUrl] } : {}),
    });
  }

  const publishedArticles = articles.filter(
    (article) => article.status === 'published' && Boolean(article.publishedAt)
  );
  const articleEntries: MetadataRoute.Sitemap =
    publishedArticles.length > 0
      ? [
          {
            url: buildAbsoluteUrl('/journal'),
            lastModified: new Date(publishedArticles[0].updatedAt || publishedArticles[0].publishedAt!),
            changeFrequency: 'weekly',
            priority: 0.75,
          },
          ...publishedArticles.map((article) => ({
            url: buildAbsoluteUrl(`/journal/${article.slug}`),
            lastModified: new Date(article.updatedAt || article.publishedAt!),
            changeFrequency: 'monthly' as const,
            priority: 0.7,
            ...(article.featuredImageUrl
              ? { images: [buildAbsoluteUrl(article.featuredImageUrl)] }
              : {}),
          })),
        ]
      : [];

  const customPageEntries: MetadataRoute.Sitemap = customPages.map((pg) => ({
    url: buildAbsoluteUrl(pg.routePath),
    lastModified: new Date(pg.updatedAt),
    changeFrequency: 'weekly',
    priority: 0.75,
    ...(pg.ogImageUrl ? { images: [buildAbsoluteUrl(pg.ogImageUrl)] } : {}),
  }));

  return [...staticEntries, ...productEntries, ...articleEntries, ...customPageEntries];
}
