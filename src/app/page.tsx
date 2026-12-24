import type { Metadata } from 'next';
import HomeView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildHomeJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata, SITE_INFO } from '@/lib/seo/site-config';

export const metadata: Metadata = buildPageMetadata({
  title: SITE_INFO.defaultTitle,
  description:
    '100% cold-pressed fresh fruit juice, natural fruit beverages, and festive gift boxes in Accra, Ghana. Zero added sugar, zero added water, chilled juice delivery.',
  canonicalPath: '/',
  absoluteTitle: true,
  keywords: [
    'BRIELLE JUICI PRESS',
    'fresh fruit juice',
    'fresh juice delivery Accra',
    'natural juice beverages',
    'fruit-based drinks Ghana',
    '100% cold-pressed juice',
    'THE ROYAL BOX',
    'THE GOLDEN BOX',
    'THE FESTIVE BOX',
  ],
});

export default async function HomePage() {
  const products = await getCachedActiveProducts();
  return (
    <>
      <JsonLd data={buildHomeJsonLd(products)} />
      <HomeView initialProducts={products} />
    </>
  );
}
