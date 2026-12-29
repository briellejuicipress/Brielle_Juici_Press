import type { Metadata } from 'next';
import AboutView from './view';
import { CmsManagedOverlayBand } from '@/components/experience/CmsPageRenderer';
import { JsonLd } from '@/components/seo/JsonLd';
import { getStorefrontExperience } from '@/lib/experience/server';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildAboutJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'About Us & Cold-Press Craft',
  description:
    'Learn how BRIELLE JUICI PRESS presses 100% cold-pressed fruit juices and festive boxes in Accra, Ghana with no added sugar and zero added water.',
  canonicalPath: '/about',
  keywords: [
    'about BRIELLE JUICI PRESS',
    'cold-pressed fruit juice Accra',
    'natural juice beverages Ghana',
    'no added sugar juice',
  ],
});

export default async function AboutPage() {
  const [experience, products] = await Promise.all([
    getStorefrontExperience('/about'),
    getCachedActiveProducts(),
  ]);
  return (
    <>
      <JsonLd data={buildAboutJsonLd()} />
      <AboutView />
      <CmsManagedOverlayBand experience={experience} products={products} />
    </>
  );
}
