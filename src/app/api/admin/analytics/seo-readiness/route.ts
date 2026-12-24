import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { resolveGaMeasurementId } from '@/lib/analytics/ga4';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { getCachedPublishedArticles } from '@/lib/seo/editorial';
import { PUBLIC_SITEMAP_ROUTES, resolveSiteUrl } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'analytics:seo-readiness', 60, 60_000);
  if (limited) return limited;

  const auth = await authorizeApi({ permission: 'analytics.read' });
  if (!auth.ok) return auth.response;

  const [products, articles] = await Promise.all([
    getCachedActiveProducts(),
    getCachedPublishedArticles(),
  ]);

  const gaMeasurementId = resolveGaMeasurementId();
  const googleVerifiedMeta = Boolean(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim());
  const bingVerifiedMeta = Boolean(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim());

  const coreRoutes: string[] = PUBLIC_SITEMAP_ROUTES.map((route) => route.path);
  if (articles.length > 0) {
    coreRoutes.push('/journal');
  }

  return NextResponse.json(
    {
      siteUrl: resolveSiteUrl(),
      googleVerificationMetaConfigured: googleVerifiedMeta,
      bingVerificationMetaConfigured: bingVerifiedMeta,
      ga4Configured: Boolean(gaMeasurementId),
      ga4ConsentAware: true,
      activeProductsCount: products.length,
      publishedArticlesCount: articles.length,
      indexableCoreRoutes: coreRoutes,
      discoveryEndpoints: ['/sitemap.xml', '/robots.txt', '/llms.txt'],
      trackedGa4Events: [
        'page_view',
        'view_item_list',
        'select_item',
        'view_item',
        'add_to_cart',
        'remove_from_cart',
        'begin_checkout',
        'purchase',
      ],
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  );
}
