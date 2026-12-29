import type { Metadata } from 'next';
import OrderView from './view';
import { CmsManagedOverlayBand } from '@/components/experience/CmsPageRenderer';
import { JsonLd } from '@/components/seo/JsonLd';
import { getStorefrontExperience } from '@/lib/experience/server';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildOrderJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Wholesale & Bulk Custom Juice Orders',
  description:
    'Request wholesale cases and custom event orders of 100% cold-pressed BRIELLE JUICI PRESS bottles (250ml, 350ml, 500ml) across Accra, Ghana.',
  canonicalPath: '/order',
  keywords: [
    'bulk cold-pressed juice Ghana',
    'wholesale fruit juice Accra',
    'corporate juice subscription Ghana',
    'event juice catering Accra',
  ],
});

export default async function OrderPage() {
  const [experience, products] = await Promise.all([
    getStorefrontExperience('/order'),
    getCachedActiveProducts(),
  ]);
  return (
    <>
      <JsonLd data={buildOrderJsonLd()} />
      <OrderView />
      <CmsManagedOverlayBand experience={experience} products={products} />
    </>
  );
}
