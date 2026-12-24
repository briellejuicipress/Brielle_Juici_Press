import type { Metadata } from 'next';
import ReviewsView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCachedPublicReviews } from '@/lib/seo/catalog-data';
import { buildReviewsJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const metadata: Metadata = buildPageMetadata({
  title: 'Customer Reviews & Verified Feedback',
  description:
    'Read verified customer feedback and ratings for BRIELLE JUICI PRESS cold-pressed juices and festive boxes delivered across Accra, Ghana.',
  canonicalPath: '/reviews',
  keywords: [
    'BRIELLE JUICI PRESS reviews',
    'cold-pressed juice reviews Accra',
    'Ghana fresh juice ratings',
  ],
});

export default async function ReviewsPage() {
  const payload = await getCachedPublicReviews();
  return (
    <>
      <JsonLd data={buildReviewsJsonLd(payload.reviews)} />
      <ReviewsView
        initialReviews={payload.reviews}
        initialAverageRating={payload.averageRating}
        initialReviewCount={payload.count}
      />
    </>
  );
}
