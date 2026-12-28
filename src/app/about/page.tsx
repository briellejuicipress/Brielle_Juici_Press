import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Droplet, Leaf, Recycle, Users } from "lucide-react";
import { ABOUT_METRICS, CRAFT_PILLARS, PRESS_STEPS } from "@/data/products";
import { SITE_CONFIG, SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "About Us & Cold-Press Craft",
  description:
    "Learn how BRIELLE JUICI PRESS crafts 100% cold-pressed fruit juices in Adjei-Kojo, Accra with zero added sugar and zero added water.",
  alternates: { canonical: `${SITE_URL}/about` },
};

const PILLAR_ICONS = {
  leaf: Leaf,
  droplet: Droplet,
  users: Users,
  recycle: Recycle,
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:px-8">
      {/* Hero Intro + Brand Visual */}
      <section className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
            Our Story &amp; Philosophy
          </span>
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Pure Fruit. Zero Compromise.
            <span className="text-shiny mt-1 block">Bottled in Ghana.</span>
          </h1>
          <p className="text-base leading-relaxed text-neutral-300 sm:text-lg">
            Founded in Accra, {SITE_CONFIG.brandName} was born from one focus:
            providing authentic 100% cold-pressed fruit juices without adding a
            single grain of sugar or drop of water.
          </p>
          <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-5 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-lime-400">
                Business Philosophy
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                Honest, small-batch cold-chain preparation from farm sourcing to
                chilled doorstep dispatch across Greater Accra every day.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-lime-400">
                Product Philosophy
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
                Slow hydraulic extraction preserves natural fruit enzymes and
                bright tropical flavour with zero heat pasteurization.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative aspect-[1478/1154] overflow-hidden rounded-3xl border border-white/10 bg-[#0b0b0b]">
            <Image
              src="/images/hero-bottles.png"
              alt="BRIELLE JUICI PRESS cold-pressed juice bottles surrounded by fresh Ghanaian pineapple, watermelon, soursop, and mint"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-contain p-4"
            />
          </div>
        </div>
      </section>

      {/* Metrics */}
      <section
        aria-label="Brand milestones"
        className="grid grid-cols-1 gap-4 min-[380px]:grid-cols-2 lg:grid-cols-4"
      >
        {ABOUT_METRICS.map((metric) => (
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

      {/* How We Craft It */}
      <section aria-labelledby="craft-process" className="space-y-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            Inside Adjei-Kojo Pressery
          </p>
          <h2
            id="craft-process"
            className="mt-1 text-2xl font-bold text-white sm:text-3xl"
          >
            How Every Batch Is Pressed &amp; Chilled
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {PRESS_STEPS.map((item) => (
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

      {/* 4 Core Commitments */}
      <section aria-labelledby="commitments-heading" className="space-y-8">
        <div className="text-center">
          <h2
            id="commitments-heading"
            className="text-2xl font-bold text-white sm:text-3xl"
          >
            Our Core Commitments
          </h2>
          <p className="mt-1 text-sm text-neutral-400">
            What goes into every single bottle of {SITE_CONFIG.shortName}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {CRAFT_PILLARS.map((pillar) => {
            const Icon = PILLAR_ICONS[pillar.icon];
            return (
              <div
                key={pillar.title}
                className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-white/30"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/10 text-white">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="text-base font-bold text-white">
                  {pillar.title}
                </h3>
                <p className="text-xs leading-relaxed text-neutral-400">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-r from-[#0b0b0b] to-[#111116] p-8 text-center sm:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-lime-500/15 blur-3xl"
        />
        <div className="relative space-y-4">
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
            Taste the Pure Difference
          </h2>
          <p className="mx-auto max-w-xl text-sm text-neutral-300">
            Experience cold-pressed Ghanaian fruit crafted without shortcuts.
            Browse our blends and gift boxes or connect with our Adjei-Kojo
            pressery directly.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href="/products"
              className="shine group inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:bg-neutral-200"
            >
              <span>Explore Our Products</span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/20 px-7 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
            >
              <span>Contact Our Team</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
