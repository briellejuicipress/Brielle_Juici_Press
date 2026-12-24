import type { Metadata } from 'next';
import AboutView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildAboutJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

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

export default function AboutPage() {
  return (
    <>
      <JsonLd data={buildAboutJsonLd()} />
      <AboutView />
    </>
  );
}
