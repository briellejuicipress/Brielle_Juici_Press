import type { Metadata } from 'next';
import ProductDetailView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  getCachedActiveProducts,
  getCachedProductBySlug,
  getCachedProductSku,
  getCachedProductVariants,
  getCachedPublicReviews,
} from '@/lib/seo/catalog-data';
import { getCachedPublishedArticlesForProduct } from '@/lib/seo/editorial';
import { buildProductDetailJsonLd } from '@/lib/seo/json-ld';
import { buildProductMetadata } from '@/lib/seo/site-config';

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCachedProductBySlug(slug);
  return buildProductMetadata(product, slug);
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, allProducts, reviewsPayload, relatedGuides] = await Promise.all([
    getCachedProductBySlug(slug),
    getCachedActiveProducts(),
    getCachedPublicReviews(slug),
    getCachedPublishedArticlesForProduct(slug),
  ]);

  const [variants, sku] = product
    ? await Promise.all([
        getCachedProductVariants(product.id),
        getCachedProductSku(product.id),
      ])
    : [[], null];

  const relatedProducts = allProducts
    .filter((item) => item.isActive && item.slug !== slug)
    .slice(0, 4);

  const schemaData = buildProductDetailJsonLd({
    product,
    sku,
    variants,
    reviews: reviewsPayload.reviews,
    averageRating: reviewsPayload.averageRating,
  });

  return (
    <>
      <JsonLd data={schemaData} />
      <ProductDetailView
        initialProduct={product}
        initialVariants={variants}
        initialRelatedProducts={relatedProducts}
        initialReviews={reviewsPayload.reviews}
        initialAverageRating={reviewsPayload.averageRating}
        initialRelatedGuides={relatedGuides}
      />
    </>
  );
}
