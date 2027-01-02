import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowRight, Droplet, Leaf, Recycle, Users } from "lucide-react";
import { SITE_URL } from "@/data/site";
import type { PillarIcon } from "@/lib/content-schema";
import { getSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    title: content.seo.aboutTitle,
    description: content.seo.aboutDescription,
    alternates: { canonical: `${SITE_URL}/about` },
    openGraph: {
      title: content.seo.aboutTitle,
      description: content.seo.aboutDescription,
      url: `${SITE_URL}/about`,
    },
  };
}

const PILLAR_ICONS: Record<PillarIcon, typeof Leaf> = {
  leaf: Leaf,
  droplet: Droplet,
  users: Users,
  recycle: Recycle,
};

export default async function AboutPage() {
  const content = await getSiteContent();
  const about = content.about;
  const order = (about.sectionOrder?.length ? about.sectionOrder : ["story","metrics","process","commitments","cta"]).filter((id)=> (about.sections as any)?.[id]?.enabled !== false);

  const blocks: Record<string, React.ReactNode> = {
    story: (
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
            {about.eyebrow}
          </span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            {about.headingLine1}
            <span className="text-shiny mt-1 block">{about.headingLine2}</span>
          </h1>
          <p className="text-base leading-relaxed text-neutral-300 sm:text-lg">
            {about.intro}
          </p>
          <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-lime-400">
                {about.businessPhilosophyTitle}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                {about.businessPhilosophyBody}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-lime-400">
                {about.productPhilosophyTitle}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                {about.productPhilosophyBody}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative aspect-[1478/1154] overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b]">
            <Image
              src={content.images.hero}
              alt={`${content.brand.brandName} cold-pressed juice bottles surrounded by fresh Ghanaian fruit`}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-4"
            />
          </div>
        </div>
      </section>
    ),
    metrics: (
      <section
        aria-label="Brand milestones"
        className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 lg:grid-cols-4"
      >
        {about.metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 text-center transition-all duration-300 hover:-translate-y-1 hover:border-white/30"
          >
            <p className="text-2xl font-black text-white sm:text-3xl">
              {metric.value}
            </p>
            <p className="mt-1.5 text-xs font-semibold text-neutral-400">
              {metric.label}
            </p>
          </div>
        ))}
      </section>
    ),
    process: (
      <section aria-labelledby="craft-process" className="space-y-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            {about.processEyebrow}
          </p>
          <h2
            id="craft-process"
            className="mt-1 text-2xl font-bold text-white sm:text-3xl"
          >
            {about.processHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {about.pressSteps.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition-colors hover:border-white/25"
            >
              <span className="font-mono-label inline-flex rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-xs font-bold text-lime-400">
                Step {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    ),
    commitments: (
      <section aria-labelledby="commitments-heading" className="space-y-8">
        <div className="text-center">
          <h2
            id="commitments-heading"
            className="text-2xl font-bold text-white sm:text-3xl"
          >
            {about.commitmentsHeading}
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            {about.commitmentsSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {about.craftPillars.map((pillar) => {
            const Icon = PILLAR_ICONS[pillar.icon];
            return (
              <div
                key={pillar.title}
                className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/30"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-white">{pillar.title}</h3>
                <p className="text-xs leading-relaxed text-neutral-400">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    ),
    cta: (
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-r from-[#0b0b0b] to-[#111116] p-8 text-center sm:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-lime-500/15 blur-3xl"
        />
        <div className="relative space-y-4">
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
            {about.ctaHeading}
          </h2>
          <p className="mx-auto max-w-xl text-sm text-neutral-300">
            {about.ctaDescription}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/products"
              className="shine group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:bg-neutral-200"
            >
              <span>{about.ctaPrimaryLabel}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/20 px-7 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
            >
              <span>{about.ctaSecondaryLabel}</span>
            </Link>
          </div>
        </div>
      </section>
    ),
  };

  return (
    <main className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:px-8">
      {order.map((id) => {
        const block = blocks[id];
        return block ? <Fragment key={id}>{block}</Fragment> : null;
      })}
    </main>
  );
}
