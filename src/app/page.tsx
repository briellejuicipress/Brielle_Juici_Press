import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Ban,
  Droplets,
  Leaf,
  MessageCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  CURATED_BOXES,
  HOME_HIGHLIGHTS,
  SIGNATURE_BLENDS,
} from "@/data/products";
import { buildWhatsAppUrl, SITE_CONFIG, SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: `${SITE_CONFIG.brandName} | 100% Cold-Pressed Fruit Juice in Accra, Ghana`,
  description: SITE_CONFIG.description,
  alternates: { canonical: `${SITE_URL}/` },
};

const MARQUEE_ITEMS = [
  "Cold-pressed daily in Accra",
  "No added sugar",
  "No added water",
  "100% real fruit",
  "Free delivery over GH₵ 150",
  "Bottled within 24 hours",
];

export default function HomePage() {
  return (
    <main>
      {/* Hero Section */}
      <section className="bg-noise relative overflow-hidden pb-16 pt-8 lg:pb-24 lg:pt-12">
        <div
          aria-hidden="true"
          className="aurora-blob -right-24 top-[-180px] h-[520px] w-[520px] bg-[radial-gradient(circle,rgba(101,163,13,0.48),transparent_65%)]"
        />
        <div
          aria-hidden="true"
          className="aurora-blob -left-32 bottom-[-220px] h-[480px] w-[480px] bg-[radial-gradient(circle,rgba(255,255,255,0.22),transparent_65%)]"
          style={{ animationDelay: "-8s" }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.05]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.6) 1px, transparent 1px)",
            backgroundSize: "64px 64px",
            maskImage:
              "radial-gradient(ellipse at 50% 0%, #000 20%, transparent 75%)",
            WebkitMaskImage:
              "radial-gradient(ellipse at 50% 0%, #000 20%, transparent 75%)",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-8">
            <div className="z-10 space-y-6 lg:col-span-6 lg:space-y-8">
              <div className="inline-flex items-center gap-2.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-1.5">
                <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.25em] text-white sm:text-xs">
                  {SITE_CONFIG.tagline}
                </span>
              </div>

              <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">
                100% Cold-Pressed
                <span className="text-shiny mt-1 block">Fresh Juices</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-neutral-300 sm:text-lg">
                Real fruits pressed daily in Adjei-Kojo, Accra. Natural cold-pressed
                fruit beverages and curated gift boxes with zero added sugar, zero
                added water, and chilled delivery across Greater Accra.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  href="/products"
                  className="shine group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-black shadow-[0_0_24px_rgba(255,255,255,0.3)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-neutral-200 hover:shadow-[0_10px_32px_-8px_rgba(255,255,255,0.55)]"
                >
                  <span>Explore Products</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>

                <Link
                  href="/contact"
                  className="group inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/20 bg-transparent px-7 py-3.5 text-sm font-medium text-white transition-all duration-300 hover:border-white/45 hover:bg-white/5"
                >
                  <span>Contact &amp; Bulk Inquiries</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </Link>
              </div>

              <div className="grid max-w-lg grid-cols-2 gap-4 border-t border-white/10 pt-8 sm:grid-cols-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-neutral-800/70 text-white">
                    <Leaf className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight text-white">100%</p>
                    <p className="text-[11px] leading-tight text-neutral-400">
                      Cold-Pressed
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-neutral-800/70 text-white">
                    <Ban className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight text-white">
                      No Added
                    </p>
                    <p className="text-[11px] leading-tight text-neutral-400">Sugar</p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/25 bg-neutral-800/70 text-white">
                    <Droplets className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight text-white">
                      No Added
                    </p>
                    <p className="text-[11px] leading-tight text-neutral-400">Water</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative flex items-center justify-center lg:col-span-6">
              <div className="relative mx-auto w-full max-w-[600px]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-8 rounded-full bg-white/15 blur-[70px]"
                />
                <div className="relative aspect-[1478/1154] drop-shadow-[0_30px_60px_rgba(0,0,0,0.85)]">
                  <Image
                    src="/images/hero-bottles.png"
                    alt="BRIELLE JUICI PRESS 100% cold-pressed fresh fruit juices and natural fruit beverages in Accra, Ghana"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 600px"
                    className="object-contain"
                  />
                </div>

                <div className="absolute -left-2 bottom-6 hidden items-center gap-2.5 rounded-2xl border border-white/10 bg-[#0b0b0b]/90 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex">
                  <ShieldCheck className="h-4 w-4 text-lime-400" aria-hidden="true" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                      Freshness
                    </p>
                    <p className="text-[10px] text-neutral-400">
                      Guaranteed daily
                    </p>
                  </div>
                </div>

                <div className="absolute -right-1 top-8 hidden items-center gap-2.5 rounded-2xl border border-white/10 bg-[#0b0b0b]/90 px-4 py-2.5 shadow-xl backdrop-blur-md sm:flex">
                  <Sparkles
                    className="h-4 w-4 text-lime-400"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-white">
                      Chilled Dispatch
                    </p>
                    <p className="text-[10px] text-neutral-400">8:00am – 8:00pm Daily</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Promise Marquee */}
      <div className="border-y border-white/5 bg-[#0a0a0a] py-4">
        <div className="marquee text-[11px] font-semibold uppercase tracking-[0.28em] text-neutral-400">
          <div className="marquee-track">
            {[0, 1].map((dup) => (
              <div
                key={dup}
                aria-hidden={dup === 1}
                className="flex shrink-0 items-center gap-10 pr-10"
              >
                {MARQUEE_ITEMS.map((item) => (
                  <span key={item} className="flex items-center gap-10">
                    <span className="whitespace-nowrap">{item}</span>
                    <span className="text-white/60">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Curated Boxes Showcase */}
      <section className="relative overflow-hidden border-b border-white/5 bg-[#0a0a0a] py-16 lg:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-64 w-[700px] -translate-x-1/2 rounded-full bg-white/5 blur-[100px]"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
                Curated Juice Collections
              </p>
              <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                Festive &amp; Gift Packages
              </h2>
            </div>
            <Link
              href="/products"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-white transition-colors hover:text-neutral-300"
            >
              <span>View Full Menu &amp; Blends</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CURATED_BOXES.map((box) => (
              <article
                key={box.id}
                className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#121212] p-4 transition-all duration-300 hover:-translate-y-1 hover:border-white/35 hover:shadow-[0_24px_50px_-20px_rgba(0,0,0,0.9)]"
              >
                <div>
                  <Link
                    href={`/products#${box.slug}`}
                    className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                  >
                    <div className="relative mb-4 h-56 w-full overflow-hidden rounded-xl bg-black/50">
                      <span className="absolute left-3 top-3 z-10 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black">
                        {box.badge}
                      </span>
                      <Image
                        src={box.image}
                        alt={box.imageAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                      />
                    </div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                      {box.totalVolume}
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-white">
                      {box.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-neutral-400">
                      {box.packSize} · {box.occasion}
                    </p>
                  </Link>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/8 pt-3.5">
                  <span className="text-base font-extrabold text-white">
                    {box.priceFormatted}
                  </span>
                  <a
                    href={buildWhatsAppUrl(
                      `Hello BRIELLE JUICI PRESS, I would like to order ${box.name} (${box.packSize}, ${box.priceFormatted}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shine inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black transition-colors hover:bg-neutral-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Order Box</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Six Signature Blends Snapshot */}
      <section className="bg-[#050508] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col justify-between gap-3 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
                250ml · 350ml · 500ml Bottles
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-white sm:text-3xl">
                Six Signature Cold-Pressed Blends
              </h2>
            </div>
            <Link
              href="/products#blends"
              className="group inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-300 hover:text-white"
            >
              <span>See All Flavours &amp; Sizes</span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SIGNATURE_BLENDS.map((blend) => (
              <div
                key={blend.code}
                className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#0b0b0b] p-4 transition-colors hover:border-white/25"
              >
                <div className="flex items-center gap-3.5">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-xs font-extrabold text-black">
                    {blend.code}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      {blend.name}
                    </h3>
                    <p className="text-xs text-neutral-400">{blend.pairing}</p>
                  </div>
                </div>
                <span className="font-mono-label shrink-0 text-xs font-semibold text-neutral-200">
                  From GH₵ {blend.priceFromGhs} (250ml)
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Column Highlights */}
      <section className="border-y border-white/5 bg-black py-12">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-4 px-4 text-center sm:px-6 md:grid-cols-4 lg:px-8">
          {HOME_HIGHLIGHTS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-white/8 bg-white/[0.02] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-white/25"
            >
              <p className="text-2xl font-black text-white sm:text-3xl">
                {item.value}
              </p>
              <p className="mt-1 text-xs font-semibold text-white">
                {item.title}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-500">
                {item.subtitle}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="relative overflow-hidden py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[380px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(101,163,13,0.22),transparent_70%)] blur-2xl"
        />
        <div className="relative mx-auto max-w-4xl px-4 text-center sm:px-6">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-neutral-300">
            <Sparkles className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            <span>Pressed for you, today</span>
          </div>
          <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
            Your daily dose of{" "}
            <span className="text-shiny inline-block">pure goodness</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base">
            Curated festive boxes and pure cold-pressed blends. Zero shortcuts.
            Delivered chilled across Greater Accra daily from 8:00am to 8:00pm.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <a
              href={buildWhatsAppUrl(
                "Hello BRIELLE JUICI PRESS, I would like to place an order for cold-pressed juice."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="shine group inline-flex min-h-[48px] items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.3)] transition-all hover:-translate-y-0.5 hover:bg-neutral-200"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Order on WhatsApp</span>
            </a>
            <Link
              href="/products"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/25 px-7 py-3.5 text-sm font-semibold text-white transition-colors hover:border-white/45 hover:bg-white/5"
            >
              <span>Browse Products</span>
              <ArrowRight
                className="h-4 w-4 transition-transform group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-white/15 px-7 py-3.5 text-sm font-medium text-neutral-200 transition-colors hover:border-white/40 hover:bg-white/5"
            >
              <span>Contact Us</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
