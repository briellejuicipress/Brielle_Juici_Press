import type { Metadata } from 'next';
import HomeView from './view';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { verifyAdminSession } from '@/lib/auth/get-current-user';
import { hasPermission } from '@/lib/auth/permissions';
import {
  getMotionEngineOperational,
  getStorefrontExperience,
} from '@/lib/experience/server';
import { buildHomeJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata, SITE_INFO } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const experience = await getStorefrontExperience('/');
  const keywords =
    experience.page.keywords.length > 0
      ? experience.page.keywords
      : [
          'BRIELLE JUICI PRESS',
          'fresh fruit juice',
          'fresh juice delivery Accra',
          'natural juice beverages',
          'fruit-based drinks Ghana',
          '100% cold-pressed juice',
          'THE ROYAL BOX',
          'THE GOLDEN BOX',
          'THE FESTIVE BOX',
        ];

  return buildPageMetadata({
    title:
      experience.page.seoTitle?.trim() ||
      experience.brand.defaultSeoTitle ||
      SITE_INFO.defaultTitle,
    description:
      experience.page.seoDescription?.trim() ||
      experience.brand.defaultSeoDescription ||
      '100% cold-pressed fresh fruit juice, natural fruit beverages, and festive gift boxes in Accra, Ghana. Zero added sugar, zero added water, chilled juice delivery.',
    canonicalPath: '/',
    absoluteTitle: true,
    imagePath: experience.page.ogImageUrl || experience.brand.defaultOgImageUrl || undefined,
    keywords,
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ motionPreview?: string }>;
}) {
  const sp = await (searchParams ?? Promise.resolve({} as { motionPreview?: string }));
  const wantsMotionDraft = sp?.motionPreview === 'draft';

  const [products, rawExperience] = await Promise.all([
    getCachedActiveProducts(),
    getStorefrontExperience('/'),
  ]);

  let experience = rawExperience;
  let isMotionDraftPreview = false;

  if (wantsMotionDraft) {
    const verification = await verifyAdminSession().catch(() => null);
    if (verification?.ok && hasPermission(verification.context.roles, 'experience.read')) {
      const operational = await getMotionEngineOperational().catch(() => null);
      if (operational?.settings) {
        const draftCore = operational.settings.draftSettings;
        experience = {
          ...rawExperience,
          motionSettings: draftCore
            ? {
                ...rawExperience.motionSettings,
                ...draftCore,
                draftSettings: null,
                hasUnpublishedDraft: false,
                draftUpdatedAt: null,
              }
            : operational.settings,
        };
        isMotionDraftPreview = true;
      }
    }
  }

  return (
    <>
      <JsonLd data={buildHomeJsonLd(products)} />
      <HomeView
        initialProducts={products}
        initialExperience={experience}
        isMotionDraftPreview={isMotionDraftPreview}
      />
    </>
  );
}
