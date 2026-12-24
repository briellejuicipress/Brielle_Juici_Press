import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Navbar } from '@/components/marketing/Navbar';
import { JsonLd } from '@/components/seo/JsonLd';
import { getCachedActiveProducts } from '@/lib/seo/catalog-data';
import {
  CONTENT_CATEGORY_MAP,
  parseStructuredMarkdown,
} from '@/lib/seo/content-strategy';
import { getCachedPublishedArticleBySlug } from '@/lib/seo/editorial';
import { buildArticleDetailJsonLd } from '@/lib/seo/json-ld';
import { buildArticleMetadata } from '@/lib/seo/site-config';
import { ArrowLeft, ArrowRight, Calendar, ExternalLink, Leaf, RefreshCw, User } from 'lucide-react';

export const dynamic = 'force-dynamic';

interface ArticlePageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ArticlePageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = await getCachedPublishedArticleBySlug(slug);
  return buildArticleMetadata(article, slug);
}

function formatEditorialDate(isoDate: string | null): string {
  if (!isoDate) return '';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GH', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default async function JournalArticlePage({ params }: ArticlePageProps) {
  const { slug } = await params;
  const [article, activeProducts] = await Promise.all([
    getCachedPublishedArticleBySlug(slug),
    getCachedActiveProducts(),
  ]);

  if (!article) {
    notFound();
  }

  const categoryMeta = CONTENT_CATEGORY_MAP[article.category];
  const relatedProducts = activeProducts.filter(
    (product) =>
      product.isActive &&
      (article.relatedProductSlugs.includes(product.slug) ||
        article.relatedProductSlugs.includes(product.id))
  );
  const blocks = parseStructuredMarkdown(article.contentMarkdown);
  const publishedDisplay = formatEditorialDate(article.publishedAt);
  const updatedDisplay = formatEditorialDate(article.updatedAt);

  return (
    <div className="min-h-screen bg-[#050508] text-white">
      <JsonLd data={buildArticleDetailJsonLd(article, relatedProducts)} />
      <Navbar />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <Link href="/" className="hover:text-white transition-colors">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <Link href="/journal" className="hover:text-white transition-colors">
            Journal
          </Link>
          <span aria-hidden="true">/</span>
          <span className="truncate text-neutral-300">{article.title}</span>
        </nav>

        <article className="space-y-10">
          <header className="space-y-5 border-b border-white/10 pb-8">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <Link
                href={`/journal?category=${article.category}`}
                className="inline-flex items-center rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-lime-400 hover:bg-lime-400/20 transition-colors"
              >
                {categoryMeta.label}
              </Link>
              {article.targetKeyword && (
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] text-neutral-400">
                  Topic: {article.targetKeyword}
                </span>
              )}
            </div>

            <h1 className="font-serif text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {article.title}
            </h1>

            <p className="text-base leading-relaxed text-neutral-300 sm:text-lg">
              {article.metaDescription}
            </p>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <User className="h-3.5 w-3.5 text-lime-400" aria-hidden="true" />
                <span>
                  By {article.authorName} · Published by {article.publisherName}
                </span>
              </span>
              {publishedDisplay && article.publishedAt && (
                <time dateTime={article.publishedAt} className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-lime-400" aria-hidden="true" />
                  <span>Published {publishedDisplay}</span>
                </time>
              )}
              {updatedDisplay && (
                <time dateTime={article.updatedAt} className="inline-flex items-center gap-1.5">
                  <RefreshCw className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <span>Updated {updatedDisplay}</span>
                </time>
              )}
            </div>
          </header>

          {article.featuredImageUrl && (
            <figure className="overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b]">
              <div className="relative aspect-[16/9] w-full">
                <Image
                  src={article.featuredImageUrl}
                  alt={article.featuredImageAlt || `${article.title} — BRIELLE JUICI PRESS`}
                  fill
                  priority
                  sizes="(max-width: 896px) 100vw, 896px"
                  unoptimized={/^https?:\/\//i.test(article.featuredImageUrl)}
                  className="object-cover"
                />
              </div>
              {article.featuredImageAlt && (
                <figcaption className="border-t border-white/5 px-5 py-3 text-xs text-neutral-400">
                  {article.featuredImageAlt}
                </figcaption>
              )}
            </figure>
          )}

          {/* Structured Markdown Body */}
          <div className="space-y-5 text-sm leading-relaxed text-neutral-300 sm:text-base">
            {blocks.map((block, index) => {
              if (block.type === 'h2') {
                return (
                  <h2
                    key={index}
                    className="pt-4 font-serif text-2xl font-bold tracking-tight text-white"
                  >
                    {block.text}
                  </h2>
                );
              }
              if (block.type === 'h3') {
                return (
                  <h3 key={index} className="pt-2 text-lg font-bold text-white">
                    {block.text}
                  </h3>
                );
              }
              if (block.type === 'list') {
                return (
                  <ul key={index} className="list-disc space-y-2 pl-6 text-neutral-300">
                    {block.items.map((item, itemIdx) => (
                      <li key={itemIdx}>{item}</li>
                    ))}
                  </ul>
                );
              }
              if (block.type === 'quote') {
                return (
                  <blockquote
                    key={index}
                    className="rounded-xl border-l-2 border-lime-400 bg-[#0b0b0b] px-5 py-3 text-sm italic text-neutral-200"
                  >
                    {block.text}
                  </blockquote>
                );
              }
              return <p key={index}>{block.text}</p>;
            })}
          </div>

          {/* Curated Internal Links */}
          {article.internalLinks.length > 0 && (
            <section
              aria-labelledby="helpful-links-heading"
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h2 id="helpful-links-heading" className="text-sm font-bold text-white">
                Explore Next on BRIELLE JUICI PRESS
              </h2>
              <div className="mt-4 flex flex-wrap gap-3">
                {article.internalLinks.map((link) => (
                  <Link
                    key={`${link.path}-${link.label}`}
                    href={link.path}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-lime-400/50 hover:text-lime-400 transition-colors"
                  >
                    <span>{link.label}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Related Live Catalog Products */}
          {relatedProducts.length > 0 && (
            <section
              aria-labelledby="related-products-heading"
              className="border-t border-white/10 pt-10"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-lime-400">
                    Mentioned Packages
                  </p>
                  <h2 id="related-products-heading" className="mt-1 font-serif text-2xl font-bold text-white">
                    Shop Related Cold-Pressed Packages
                  </h2>
                </div>
                <Link
                  href="/menu"
                  className="text-xs font-semibold text-white hover:text-lime-400 transition-colors"
                >
                  View Menu &rarr;
                </Link>
              </div>
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {relatedProducts.map((product) => (
                  <Link
                    key={product.id}
                    href={`/catalog/${product.slug}`}
                    className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b0b] p-4 hover:border-white/30 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="relative h-40 w-full overflow-hidden rounded-xl bg-black/50">
                        {product.image ? (
                          <Image
                            src={product.image}
                            alt={`${product.name} — BRIELLE JUICI PRESS`}
                            fill
                            sizes="(max-width: 768px) 100vw, 33vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-600">
                            <Leaf className="h-6 w-6" aria-hidden="true" />
                          </div>
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                          {product.category}
                        </p>
                        <h3 className="mt-0.5 text-sm font-bold text-white">{product.name}</h3>
                        {product.subtitle && (
                          <p className="text-xs text-neutral-400">{product.subtitle}</p>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-xs">
                      <span className="font-extrabold text-white">
                        GH₵ {product.price.toFixed(2)}
                      </span>
                      <span className="font-semibold text-lime-400">
                        View Product &rarr;
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Cited External Sources */}
          {article.sources.length > 0 && (
            <section
              aria-labelledby="sources-heading"
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h2 id="sources-heading" className="text-sm font-bold text-white">
                Sources &amp; References
              </h2>
              <ul className="mt-3 space-y-2 text-xs text-neutral-400">
                {article.sources.map((source) => (
                  <li key={`${source.url}-${source.label}`}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-neutral-300 underline decoration-white/25 hover:text-lime-400"
                    >
                      <span>{source.label}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        <div className="mt-12 border-t border-white/10 pt-8">
          <Link
            href="/journal"
            className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to BRIELLE Journal</span>
          </Link>
        </div>
      </main>
    </div>
  );
}
