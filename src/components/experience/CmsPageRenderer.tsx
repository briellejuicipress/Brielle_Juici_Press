import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Film, Leaf, Sparkles } from 'lucide-react';
import type { CatalogProduct } from '@/lib/commerce/types';
import type {
  ExperienceSectionRecord,
  StorefrontExperiencePayload,
} from '@/lib/experience/types';
import {
  isSafeExperienceMediaUrl,
  isSectionActiveLive,
  sanitizeExperienceHref,
} from '@/lib/experience/workflow';

function asText(val: unknown, fallback = ''): string {
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

interface CmsPageRendererProps {
  experience: StorefrontExperiencePayload;
  products?: CatalogProduct[];
  includeHero?: boolean;
}

export function CmsPageRenderer({
  experience,
  products = [],
  includeHero = true,
}: CmsPageRendererProps) {
  const now = new Date();
  const sections = experience.page.sections
    .filter((sec) => sec.isVisible && isSectionActiveLive(sec, now))
    .filter((sec) => sec.sectionType !== 'footer')
    .filter((sec) => (includeHero ? true : sec.sectionType !== 'hero'))
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (sections.length === 0) return null;

  return (
    <div className="space-y-8">
      {sections.map((section) => renderCmsSection(section, experience, products))}
    </div>
  );
}

function renderCmsSection(
  section: ExperienceSectionRecord,
  experience: StorefrontExperiencePayload,
  products: CatalogProduct[]
) {
  const c = section.content;
  const primaryMediaUrl =
    typeof c.primaryMediaUrl === 'string' && isSafeExperienceMediaUrl(c.primaryMediaUrl)
      ? c.primaryMediaUrl.trim()
      : '';

  if (section.sectionType === 'hero') {
    const ctaLabel = asText(c.primaryCtaLabel, 'Explore Menu');
    const ctaHref = sanitizeExperienceHref(c.primaryCtaHref, '/menu');
    const secLabel = asText(c.secondaryCtaLabel);
    const secHref = sanitizeExperienceHref(c.secondaryCtaHref, '/order');

    return (
      <section
        key={section.id}
        className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-white/10 bg-[#07110a] p-6 sm:p-10 lg:grid-cols-12"
      >
        <div className={primaryMediaUrl ? 'space-y-4 lg:col-span-7' : 'space-y-4 lg:col-span-12'}>
          {asText(c.eyebrow) && (
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#a3e635]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {asText(c.eyebrow)}
            </p>
          )}
          <h1 className="font-serif text-3xl font-bold text-white sm:text-4xl lg:text-5xl">
            {asText(c.headingLine1 || c.heading, section.title)}{' '}
            {asText(c.headingHighlight) && (
              <span className="text-[#a3e635]">{asText(c.headingHighlight)}</span>
            )}
          </h1>
          {asText(c.subtitle || c.body) && (
            <p className="max-w-2xl text-sm leading-relaxed text-neutral-300">
              {asText(c.subtitle || c.body)}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            {ctaLabel && (
              <Link
                href={ctaHref}
                className="brielle-cta-green cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-3 text-xs font-extrabold uppercase tracking-wider"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
            {secLabel && (
              <Link
                href={secHref}
                className="cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-3 text-xs font-bold uppercase tracking-wider text-white hover:border-[#84cc16]/50"
              >
                <span>{secLabel}</span>
              </Link>
            )}
          </div>
        </div>
        {primaryMediaUrl && (
          <div className="relative h-64 overflow-hidden rounded-2xl border border-white/10 bg-black/40 lg:col-span-5">
            <Image
              src={primaryMediaUrl}
              alt={asText(c.primaryMediaAlt, section.title)}
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-contain p-3"
            />
          </div>
        )}
      </section>
    );
  }

  if (section.sectionType === 'featured_products') {
    const maxItems = Math.min(8, Math.max(1, Number(c.maxItems ?? 4)));
    const mode = asText(c.selectionMode, 'all');
    const selectedSlugs = Array.isArray(c.productSlugs) ? c.productSlugs.map(String) : [];
    const filtered =
      mode === 'custom_selection' && selectedSlugs.length > 0
        ? products.filter((p) => selectedSlugs.includes(p.slug))
        : mode === 'packages'
          ? products.filter((p) => p.category.toLowerCase() === 'packages')
          : products;
    const display = (filtered.length > 0 ? filtered : products).slice(0, maxItems);

    if (display.length === 0) return null;

    return (
      <section
        key={section.id}
        className="space-y-5 rounded-3xl border border-white/10 bg-[#07110a] p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            {asText(c.eyebrow) && (
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a3e635]">
                {asText(c.eyebrow)}
              </p>
            )}
            <h2 className="mt-1 font-serif text-2xl font-bold text-white sm:text-3xl">
              {asText(c.heading, section.title)}
            </h2>
          </div>
          <Link
            href={sanitizeExperienceHref(c.ctaHref, '/menu')}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-[#a3e635] hover:underline"
          >
            <span>{asText(c.ctaLabel, 'View Full Menu')}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {display.map((prod) => (
            <Link
              key={prod.id}
              href={`/catalog/${prod.slug}`}
              className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#09150d] p-4 transition hover:border-[#84cc16]/45"
            >
              <div>
                <div className="relative mb-3 flex h-40 w-full items-center justify-center overflow-hidden rounded-xl bg-black/40">
                  {prod.image ? (
                    <Image
                      src={prod.image}
                      alt={prod.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <Leaf className="h-7 w-7 text-neutral-600" />
                  )}
                </div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                  {prod.category}
                </p>
                <h3 className="mt-0.5 text-base font-bold text-white group-hover:text-[#d9f99d]">
                  {prod.name}
                </h3>
                <p className="text-xs text-neutral-400">{prod.subtitle}</p>
              </div>
              <p className="mt-3 border-t border-white/10 pt-2.5 text-sm font-extrabold text-white">
                GH₵{' '}
                {prod.price.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </p>
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (section.sectionType === 'product_collections') {
    const collections = Array.isArray(c.collections)
      ? (c.collections as Array<{
          title?: string;
          subtitle?: string;
          href?: string;
          badge?: string;
        }>)
      : [];

    return (
      <section
        key={section.id}
        className="space-y-4 rounded-3xl border border-white/10 bg-[#07110a] p-6 sm:p-8"
      >
        {asText(c.eyebrow) && (
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#a3e635]">
            {asText(c.eyebrow)}
          </p>
        )}
        <h2 className="font-serif text-2xl font-bold text-white">
          {asText(c.heading, section.title)}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {collections.map((col, idx) => (
            <Link
              key={`${col.title ?? idx}-${idx}`}
              href={sanitizeExperienceHref(col.href, '/menu')}
              className="rounded-2xl border border-white/10 bg-[#09150d] p-5 transition hover:border-[#84cc16]/45"
            >
              {col.badge && (
                <span className="inline-block rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#a3e635]">
                  {col.badge}
                </span>
              )}
              <h3 className="mt-2 font-serif text-lg font-bold text-white">{col.title}</h3>
              {col.subtitle && (
                <p className="mt-1 text-xs leading-relaxed text-neutral-300">{col.subtitle}</p>
              )}
            </Link>
          ))}
        </div>
      </section>
    );
  }

  if (section.sectionType === 'brand_values') {
    const items = Array.isArray(c.items)
      ? (c.items as Array<{
          prefix?: string;
          value?: number;
          suffix?: string;
          title?: string;
          copy?: string;
        }>)
      : [];
    return (
      <section
        key={section.id}
        className="grid grid-cols-2 gap-4 md:grid-cols-4"
      >
        {items.map((item, idx) => (
          <div
            key={`${item.title ?? idx}-${idx}`}
            className="rounded-2xl border border-white/10 bg-[#08120b] p-5 text-center"
          >
            <p className="text-2xl font-black text-[#a3e635]">
              {String(item.prefix ?? '')}
              {String(item.value ?? '')}
              {String(item.suffix ?? '')}
            </p>
            <p className="mt-1 text-xs font-semibold text-white">{item.title}</p>
            {item.copy && <p className="mt-0.5 text-[11px] text-neutral-400">{item.copy}</p>}
          </div>
        ))}
      </section>
    );
  }

  if (section.sectionType === 'video_showcase') {
    const posterUrl =
      typeof c.posterUrl === 'string' && isSafeExperienceMediaUrl(c.posterUrl)
        ? c.posterUrl
        : '/images/hero-bottles.png';
    return (
      <section
        key={section.id}
        className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-white/10 bg-[#07110a] p-6 sm:p-8 lg:grid-cols-12"
      >
        <div className="space-y-3 lg:col-span-7">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#a3e635]">
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            {asText(c.eyebrow, 'Video Showcase')}
          </p>
          <h2 className="font-serif text-2xl font-bold text-white sm:text-3xl">
            {asText(c.heading, section.title)}
          </h2>
          {asText(c.subtitle) && (
            <p className="text-sm text-neutral-300">{asText(c.subtitle)}</p>
          )}
          {asText(c.primaryCtaLabel) && (
            <Link
              href={sanitizeExperienceHref(c.primaryCtaHref, '/menu')}
              className="brielle-cta-green cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider"
            >
              <span>{asText(c.primaryCtaLabel)}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
        <div className="relative h-56 overflow-hidden rounded-2xl border border-white/10 bg-black/40 lg:col-span-5">
          <Image
            src={posterUrl}
            alt={asText(c.heading, section.title)}
            fill
            sizes="(max-width: 1024px) 100vw, 40vw"
            className="object-cover"
          />
        </div>
      </section>
    );
  }

  const highlights = Array.isArray(c.highlights)
    ? (c.highlights as Array<{ tag?: string; title?: string; detail?: string }>)
    : [];
  const primaryLabel = asText(c.primaryCtaLabel || c.ctaLabel);
  const primaryHref = sanitizeExperienceHref(c.primaryCtaHref || c.ctaHref, '/menu');
  const secondaryLabel = asText(c.secondaryCtaLabel);
  const secondaryHref = sanitizeExperienceHref(c.secondaryCtaHref, '/reviews');

  return (
    <section
      key={section.id}
      className="space-y-6 rounded-3xl border border-white/10 bg-[#08120b] p-6 sm:p-8"
      style={{ borderColor: experience.theme.tokens.borderColor }}
    >
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        <div className={primaryMediaUrl ? 'space-y-3 lg:col-span-7' : 'space-y-3 lg:col-span-12'}>
          {asText(c.eyebrow) && (
            <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#a3e635]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {asText(c.eyebrow)}
            </p>
          )}
          <h2 className="font-serif text-2xl font-bold text-white sm:text-3xl">
            {asText(c.heading || c.headingLine1, section.title)}{' '}
            {asText(c.headingHighlight) && (
              <span className="text-[#a3e635]">{asText(c.headingHighlight)}</span>
            )}
          </h2>
          {asText(c.subtitle || c.body) && (
            <p className="max-w-2xl text-sm leading-relaxed text-neutral-300">
              {asText(c.subtitle || c.body)}
            </p>
          )}
          {(primaryLabel || secondaryLabel) && (
            <div className="flex flex-wrap gap-3 pt-1">
              {primaryLabel && (
                <Link
                  href={primaryHref}
                  className="brielle-cta-green cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full px-6 py-2.5 text-xs font-extrabold uppercase tracking-wider"
                >
                  <span>{primaryLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              {secondaryLabel && (
                <Link
                  href={secondaryHref}
                  className="cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:border-[#84cc16]/50"
                >
                  <span>{secondaryLabel}</span>
                </Link>
              )}
            </div>
          )}
        </div>
        {primaryMediaUrl && (
          <div className="relative h-56 overflow-hidden rounded-2xl border border-white/10 bg-black/40 lg:col-span-5">
            <Image
              src={primaryMediaUrl}
              alt={asText(c.primaryMediaAlt, section.title)}
              fill
              sizes="(max-width: 1024px) 100vw, 40vw"
              className="object-cover"
            />
          </div>
        )}
      </div>

      {highlights.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {highlights.map((hl, idx) => (
            <div
              key={`${hl.title ?? idx}-${idx}`}
              className="rounded-2xl border border-white/10 bg-[#050b07] p-4"
            >
              {hl.tag && (
                <span className="inline-block rounded-full border border-[#84cc16]/30 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#a3e635]">
                  {hl.tag}
                </span>
              )}
              <h3 className="mt-2 font-serif text-base font-bold text-white">{hl.title}</h3>
              {hl.detail && (
                <p className="mt-1 text-xs leading-relaxed text-neutral-300">{hl.detail}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Renders approved published CMS sections on existing public marketing routes
 * (`/menu`, `/about`, `/order`, `/reviews`, `/contact`) without altering base
 * page layout when no custom published override exists.
 */
export function CmsManagedOverlayBand({
  experience,
  products = [],
}: {
  experience: StorefrontExperiencePayload;
  products?: CatalogProduct[];
}) {
  if (
    !experience.pageFound ||
    experience.source !== 'database' ||
    experience.page.status !== 'published'
  ) {
    return null;
  }

  const now = new Date();
  const activeSections = experience.page.sections.filter(
    (s) => s.isVisible && isSectionActiveLive(s, now) && s.sectionType !== 'footer'
  );
  if (activeSections.length === 0) return null;

  return (
    <aside
      aria-label="Published website announcements and featured updates"
      className="border-t border-white/10 bg-[#040805] py-10 pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <CmsPageRenderer experience={experience} products={products} includeHero={false} />
      </div>
    </aside>
  );
}
