"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Droplet,
  Leaf,
  MessageCircle,
  Package,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ACCENT_CLASSES,
  buildWhatsAppUrl,
  formatGhs,
  type SiteContent,
} from "@/lib/content-schema";

type FilterTab = "all" | "boxes" | "blends";

export function ProductsCatalog({
  content,
  showBoxes: showBoxesProp,
  showBlends: showBlendsProp,
  showIntro = true,
  showTrust = true,
}: {
  content: SiteContent;
  showBoxes?: boolean;
  showBlends?: boolean;
  showIntro?: boolean;
  showTrust?: boolean;
}) {
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const products = content.products;

  const externalControl = showBoxesProp !== undefined || showBlendsProp !== undefined;
  const allowBoxes = showBoxesProp ?? true;
  const allowBlends = showBlendsProp ?? true;
  const showBoxes = allowBoxes && (externalControl ? true : (activeTab === "all" || activeTab === "boxes"));
  const showBlends = allowBlends && (externalControl ? true : (activeTab === "all" || activeTab === "blends"));
  const showTabs = !externalControl && showIntro;

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: products.allTabLabel },
    { id: "boxes", label: products.boxesTabLabel },
    { id: "blends", label: products.blendsTabLabel },
  ];

  return (
    <div className="space-y-12">
      {/* Filter Pills */}
      {showTabs && (<div
        role="tablist"
        aria-label="Filter product categories"
        className="flex flex-wrap items-center gap-2.5"
      >
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] rounded-full px-5 text-xs font-semibold transition-all duration-200 ${
                active
                  ? "bg-white text-black shadow-[0_0_18px_rgba(255,255,255,0.35)]"
                  : "border border-white/10 bg-white/5 text-neutral-300 hover:border-white/25 hover:bg-white/10 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>)}

      {/* Curated Boxes */}
      {showBoxes && (
        <section aria-labelledby="boxes-heading" className="space-y-6">
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-lime-400">
                {products.boxesEyebrow}
              </p>
              <h2
                id="boxes-heading"
                className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
              >
                {products.boxesHeading}
              </h2>
            </div>
            <p className="text-xs text-neutral-400">{products.boxesNote}</p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {products.curatedBoxes.map((box) => (
              <article
                key={box.id}
                id={box.slug}
                className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0d0d0d] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-white/35 hover:shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9)]"
              >
                <div className="space-y-4">
                  <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-black/50">
                    <span className="absolute left-3 top-3 z-10 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-black shadow-md">
                      {box.badge}
                    </span>
                    <Image
                      src={box.image}
                      alt={box.imageAlt}
                      fill
                      sizes="(max-width: 1024px) 100vw, 33vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      <span>{box.packSize}</span>
                      <span className="text-lime-400">{box.totalVolume}</span>
                    </div>
                    <h3 className="text-xl font-extrabold text-white">{box.name}</h3>
                    <p className="text-xs leading-relaxed text-neutral-400">
                      {box.description}
                    </p>
                  </div>

                  <div className="space-y-2 border-t border-white/8 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-300">
                      Ingredients
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {box.ingredients.map((item) => (
                        <span
                          key={item}
                          className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] text-neutral-300"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-white/8 bg-black/40 p-2.5 text-center">
                    <div>
                      <p className="text-[10px] text-neutral-500">Energy</p>
                      <p className="text-xs font-semibold text-white">
                        {box.nutrition.calories}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-neutral-500">Carbs</p>
                      <p className="text-xs font-semibold text-white">
                        {box.nutrition.carbs}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-neutral-500">Protein</p>
                      <p className="text-xs font-semibold text-white">
                        {box.nutrition.protein}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-neutral-500">Fat</p>
                      <p className="text-xs font-semibold text-white">
                        {box.nutrition.fat}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                      Package Price
                    </p>
                    <p className="text-xl font-black text-white">
                      {box.priceFormatted}
                    </p>
                  </div>
                  <a
                    href={buildWhatsAppUrl(
                      content.contact.whatsappNumber,
                      `Hello ${content.brand.brandName}, I would like to order ${box.name} (${box.packSize}, ${box.priceFormatted}).`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shine inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-black transition-all hover:bg-neutral-200"
                  >
                    <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Order on WhatsApp</span>
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Signature Blends */}
      {showBlends && (
        <section
          id="blends"
          aria-labelledby="blends-heading"
          className="space-y-6"
        >
          <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-lime-400">
                {products.blendsEyebrow}
              </p>
              <h2
                id="blends-heading"
                className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
              >
                {products.blendsHeading}
              </h2>
            </div>
            <Link
              href="/delivery"
              className="inline-flex items-center gap-1 text-xs font-semibold text-white hover:text-neutral-300"
            >
              <span>{products.wholesaleLinkLabel}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.signatureBlends.map((blend) => {
              const accent = ACCENT_CLASSES[blend.accent];
              return (
                <article
                  key={blend.code}
                  className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] p-5 transition-all duration-300 hover:-translate-y-1 hover:border-white/30"
                >
                  <div
                    className={`pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b ${accent.gradient}`}
                    aria-hidden="true"
                  />

                  <div className="relative space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white text-xs font-extrabold text-black">
                          {blend.code}
                        </span>
                        <div>
                          <h3 className="text-base font-bold text-white">
                            {blend.name}
                          </h3>
                          <p className="text-xs text-neutral-400">
                            {blend.pairing}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${accent.dot}`}
                          aria-hidden="true"
                        />
                        {blend.category}
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed text-neutral-400">
                      {blend.tastingNote}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {blend.sizes.map((size) => (
                        <span
                          key={size}
                          className="font-mono-label rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-0.5 text-[11px] text-neutral-300"
                        >
                          {size}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="relative mt-5 flex items-center justify-between gap-3 border-t border-white/8 pt-4">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                        {products.blendPriceCaption}
                      </p>
                      <p className="font-mono-label text-base font-bold text-white">
                        {formatGhs(blend.priceFromGhs, content.delivery.currencySymbol)}.00{" "}
                        <span className="text-xs font-normal text-neutral-400">
                          / 250ml
                        </span>
                      </p>
                    </div>
                    <a
                      href={buildWhatsAppUrl(
                        content.contact.whatsappNumber,
                        `Hello ${content.brand.brandName}, I would like to order ${blend.name} (${blend.pairing}).`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-white/45 hover:bg-white/10"
                    >
                      <span>Inquire</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Trust Strip */}
      {showTrust && (<div className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-5 sm:p-6">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {products.trustStrip.map((item, idx) => {
            const Icon = [Leaf, Sparkles, Droplet, Package, ShieldCheck][idx % 5];
            return (
              <div key={item.value + item.label} className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-bold text-white">{item.value}</p>
                  <p className="text-[11px] text-neutral-400">{item.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>)}
    </div>
  );
}
