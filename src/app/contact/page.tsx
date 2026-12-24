import type { Metadata } from 'next';
import ContactView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCommerceConfig } from '@/lib/commerce/config';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { buildContactJsonLd } from '@/lib/seo/json-ld';
import { buildBrielleFaqs, buildPageMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildPageMetadata({
  title: 'Contact Us, Accra Location & FAQs',
  description:
    'Visit or contact BRIELLE JUICI PRESS at Janelle Apartment, Adjei-Kojo, Accra, Ghana. Open daily 8:00am - 8:00pm with answers on ordering, Accra delivery, and MTN Mobile Money.',
  canonicalPath: '/contact',
  keywords: [
    'contact BRIELLE JUICI PRESS',
    'Adjei-Kojo Accra juice shop',
    'BRIELLE WhatsApp orders Ghana',
    'fresh juice delivery hours Accra',
    'BRIELLE JUICI PRESS FAQ',
  ],
});

export default async function ContactPage() {
  const [products, commerceConfig] = await Promise.all([
    getCachedActiveProducts(),
    getCommerceConfig(),
  ]);

  const faqs = buildBrielleFaqs({
    products,
    deliveryFeeGhs: commerceConfig?.deliveryFee,
    freeDeliveryThresholdGhs: commerceConfig?.freeDeliveryThreshold,
  });

  return (
    <>
      <JsonLd data={buildContactJsonLd(faqs)} />
      <ContactView faqs={faqs} />
    </>
  );
}
