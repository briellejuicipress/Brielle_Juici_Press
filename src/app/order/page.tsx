import type { Metadata } from 'next';
import OrderView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { buildOrderJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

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

export default function OrderPage() {
  return (
    <>
      <JsonLd data={buildOrderJsonLd()} />
      <OrderView />
    </>
  );
}
