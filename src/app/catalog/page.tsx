import type { Metadata } from 'next';
import MenuView from '@/app/menu/view';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildMenuJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildPageMetadata({
  title: 'Juice & Package Catalog',
  description:
    'Explore active cold-pressed fruit juices and curated festive boxes available for chilled delivery in Accra, Ghana.',
  canonicalPath: '/menu',
  keywords: [
    'BRIELLE juice catalog',
    'cold-pressed fruit juice catalog Ghana',
    'festive juice packages Accra',
  ],
});

export default async function CatalogPage() {
  const products = await getCachedActiveProducts();
  return (
    <>
      <JsonLd data={buildMenuJsonLd(products)} />
      <MenuView initialProducts={products} />
    </>
  );
}
