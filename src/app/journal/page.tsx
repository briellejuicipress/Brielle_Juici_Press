import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/marketing/Navbar';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  CONTENT_CATEGORIES,
  CONTENT_CATEGORY_MAP,
  type ContentCategoryId,
} from '@/lib/seo/content-strategy';
import { getCachedPublishedArticles } from '@/lib/seo/editorial';
import { buildJournalIndexJsonLd } from '@/lib/seo/json-ld';
import { buildPageMetadata } from '@/lib/seo/site-config';
import { ArrowRight, BookOpen, Calendar, Leaf } from 'lucide-react';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const articles = await getCachedPublishedArticles();
  const hasPublished = articles.length > 0;

  return buildPageMetadata({
    title: 'Juice Journal & Cold-Pressed Guides',
    description:
      'Editorial guides from BRIELLE JUICI PRESS covering 100% cold-pressed juice craft, festive package comparisons, chilled storage, and Accra delivery.',
    canonicalPath: '/journal',
    keywords: [
      'BRIELLE JUICI PRESS journal',
      'cold-pressed juice guides Ghana',
      'fresh fruit juice storage tips',
      'Accra juice delivery guide',
    ],
    noIndex: !hasPublished,
  });
}

function formatEditorialDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface JournalPageProps {
  searchParams: Promise<{ category?: string }>;
}

export default async function JournalPage({ searchParams }: JournalPageProps) {
  const [{ category }, publishedArticles] = await Promise.all([
    searchParams,
    getCachedPublishedArticles(),
  ]);

  const activeCategory =
    category && category in CONTENT_CATEGORY_MAP ? (category as ContentCategoryId) : null;

  const filteredArticles = activeCategory
    ? publishedArticles.filter((article) => article.category === activeCategory)
    : publishedArticles;

  return (
    <div className="min-h-screen bg-[#050508] text-white">
      <JsonLd data={buildJournalIndexJsonLd(publishedArticles)} />
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-2 text-xs text-neutral-500">
          <Link href="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-neutral-300">Journal</span>
        </nav>

        <header className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-lime-400">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>BRIELLE Editorial &amp; Education</span>
          </div>
          <h1 className="font-serif text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Cold-Pressed Juice Journal &amp; Buying Guides
          </h1>
          <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
            Factual guides from our Accra pressery on cold-pressed ingredients, package selection,
            chilled fruit storage, and online ordering. Articles appear here only after editorial
            review and explicit approval.
          </p>
        </header>

        {/* 4 Editorial Categories */}
        <section aria-labelledby="categories-heading" className="mt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="categories-heading" className="text-xs font-bold uppercase tracking-[0.2em] text-neutral-400">
              Editorial Pillars
            </h2>
            {activeCategory && (
              <Link
                href="/journal"
                className="text-xs font-semibold text-lime-400 hover:text-lime-300 transition-colors"
              >
                Show all categories
              </Link>
            )}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CONTENT_CATEGORIES.map((cat) => {
              const selected = activeCategory === cat.id;
              return (
                <article
                  key={cat.id}
                  className={`flex flex-col justify-between rounded-2xl border p-5 transition-colors ${
                    selected
                      ? 'border-lime-400/50 bg-[#0d110a]'
                      : 'border-white/10 bg-[#0b0b0b] hover:border-white/20'
                  }`}
                >
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-lime-400">
                      {cat.shortLabel}
                    </p>
                    <h3 className="mt-1.5 text-sm font-bold text-white">{cat.label}</h3>
                    <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                      {cat.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-white/5 pt-3 text-xs">
                    <Link
                      href={publishedArticles.length > 0 ? `/journal?category=${cat.id}` : cat.defaultCtaPath}
                      className="inline-flex items-center gap-1 font-semibold text-white hover:text-lime-400 transition-colors"
                    >
                      <span>{publishedArticles.length > 0 ? 'Filter Guides' : cat.defaultCtaLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Published Articles Grid */}
        <section aria-labelledby="articles-heading" className="mt-14 border-t border-white/10 pt-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="articles-heading" className="font-serif text-2xl font-bold text-white sm:text-3xl">
              {activeCategory ? CONTENT_CATEGORY_MAP[activeCategory].label : 'Published Guides'}
            </h2>
            <span className="text-xs text-neutral-500">
              {filteredArticles.length}{' '}
              {filteredArticles.length === 1 ? 'published article' : 'published articles'}
            </span>
          </div>

          {filteredArticles.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#0b0b0b] p-8 text-center">
              <Leaf className="mx-auto h-7 w-7 text-lime-400" aria-hidden="true" />
              <h3 className="mt-3 text-base font-bold text-white">
                No Approved Articles Published Yet
              </h3>
              <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-neutral-400">
                Our editorial team reviews every draft for accuracy before publishing. In the meantime,
                explore verified product details on our Menu or check Accra delivery and ordering
                answers on our Contact FAQ page.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
                <Link
                  href="/menu"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white px-4 py-2 font-bold text-black hover:bg-neutral-200 transition-colors"
                >
                  <span>Browse Menu</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact#faq"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2 font-semibold text-white hover:bg-white/5 transition-colors"
                >
                  <span>Read Customer FAQs</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredArticles.map((article) => {
                const categoryMeta = CONTENT_CATEGORY_MAP[article.category];
                const dateLabel = formatEditorialDate(article.publishedAt ?? article.updatedAt);
                return (
                  <article
                    key={article.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] transition-colors hover:border-white/25"
                  >
                    <div>
                      {article.featuredImageUrl && (
                        <div className="relative aspect-[16/9] w-full overflow-hidden bg-black/50">
                          <Image
                            src={article.featuredImageUrl}
                            alt={article.featuredImageAlt || article.title}
                            fill
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                            unoptimized={/^https?:\/\//i.test(article.featuredImageUrl)}
                            className="object-cover"
                          />
                        </div>
                      )}
                      <div className="p-6">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-lime-400">
                            {categoryMeta.shortLabel}
                          </span>
                          {dateLabel && (
                            <time
                              dateTime={article.publishedAt ?? article.updatedAt}
                              className="inline-flex items-center gap-1 text-neutral-500"
                            >
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              <span>{dateLabel}</span>
                            </time>
                          )}
                        </div>
                        <h3 className="mt-2.5 text-lg font-bold leading-snug text-white">
                          <Link
                            href={`/journal/${article.slug}`}
                            className="hover:text-lime-400 transition-colors"
                          >
                            {article.title}
                          </Link>
                        </h3>
                        <p className="mt-2 text-xs leading-relaxed text-neutral-400">
                          {article.excerpt || article.metaDescription}
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-white/5 px-6 py-4">
                      <Link
                        href={`/journal/${article.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-white hover:text-lime-400 transition-colors"
                      >
                        <span>Read Guide</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
