import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { CmsPageRenderer } from '@/components/experience/CmsPageRenderer';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import { getStorefrontExperience } from '@/lib/experience/server';
import { slugifyExperienceSlug } from '@/lib/experience/workflow';
import { buildPageMetadata } from '@/lib/seo/site-config';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: RouteContext): Promise<Metadata> {
  const { slug } = await params;
  const routePath = `/collections/${slugifyExperienceSlug(slug)}`;
  const exp = await getStorefrontExperience(routePath);

  if (
    !exp.pageFound ||
    exp.source !== 'database' ||
    exp.page.routePath !== routePath ||
    exp.page.status !== 'published'
  ) {
    return buildPageMetadata({
      title: 'Collection Not Found',
      description: 'Requested BRIELLE JUICI PRESS collection page was not found.',
      canonicalPath: routePath,
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: exp.page.seoTitle || exp.page.title,
    description: exp.page.seoDescription || exp.page.summary || exp.brand.defaultSeoDescription,
    canonicalPath: routePath,
    imagePath: exp.page.ogImageUrl || exp.brand.defaultOgImageUrl || undefined,
    keywords: exp.page.keywords,
  });
}

export default async function CustomExperienceCollectionPage({ params }: RouteContext) {
  const { slug } = await params;
  const cleanSlug = slugifyExperienceSlug(slug);
  const routePath = `/collections/${cleanSlug}`;
  const [exp, products] = await Promise.all([
    getStorefrontExperience(routePath),
    getCachedActiveProducts(),
  ]);

  // Only render custom pages that have been explicitly published for this exact routePath
  if (
    !exp.pageFound ||
    exp.source !== 'database' ||
    exp.page.routePath !== routePath ||
    exp.page.status !== 'published'
  ) {
    notFound();
  }

  return (
    <div
      className="min-h-screen text-white"
      style={{
        backgroundColor: exp.theme.tokens.backgroundColor,
        color: exp.theme.tokens.textPrimary,
      }}
    >
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-12 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 md:pb-12">
        <CmsPageRenderer experience={exp} products={products} />
      </main>
    </div>
  );
}
