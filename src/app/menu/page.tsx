import type { Metadata } from 'next';
import MenuView from './view';
import { CmsManagedOverlayBand } from '@/components/experience/CmsPageRenderer';
import { JsonLd } from '@/components/seo/JsonLd';
import { getStorefrontExperience } from '@/lib/experience/server';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildMenuJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Menu & Christmas Festive Packages',
  description:
    'Browse 100% cold-pressed fruit juices and Christmas festive gift packages from BRIELLE JUICI PRESS. Cold-chain delivery across Accra, Ghana.',
  canonicalPath: '/menu',
  keywords: [
    'BRIELLE JUICI PRESS menu',
    'cold-pressed juice menu Accra',
    'Christmas festive juice packages Ghana',
    'THE ROYAL BOX 60 bottles',
    'THE GOLDEN BOX 40 bottles',
    'THE FESTIVE BOX 24 bottles',
  ],
});

export default async function MenuPage() {
  const [products, experience] = await Promise.all([
    getCachedActiveProducts(),
    getStorefrontExperience('/menu'),
  ]);
  return (
    <>
      <JsonLd data={buildMenuJsonLd(products)} />
      <MenuView initialProducts={products} />
      <CmsManagedOverlayBand experience={experience} products={products} />
    </>
  );
}
