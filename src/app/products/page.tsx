import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { ProductsCatalog } from "@/components/ProductsCatalog";
import { CURATED_BOXES } from "@/data/products";
import { buildWhatsAppUrl, SITE_CONFIG, SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "Products, Signature Blends & Curated Boxes",
  description:
    "Explore 100% cold-pressed fruit juices (Golden Passion, Cool Tropics, Crimson Gold, Ginger Zing, Tropic Mist, Sweet Melon) and curated festive boxes in Accra, Ghana.",
  alternates: { canonical: `${SITE_URL}/products` },
};

const catalogJsonLd = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: `${SITE_CONFIG.brandName} Product Catalog`,
  numberOfItems: CURATED_BOXES.length,
  itemListElement: CURATED_BOXES.map((box, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    name: box.name,
    url: `${SITE_URL}/products#${box.slug}`,
  })),
};

export default function ProductsPage() {
  return (
    <main className="relative mx-auto max-w-7xl space-y-12 px-4 py-12 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(catalogJsonLd) }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 right-0 h-72 w-72 rounded-full bg-lime-500/10 blur-[110px]"
      />

      <div className="relative flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            Our Menu &amp; Packages
          </span>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            Fresh Juices,{" "}
            <span className="text-shiny inline-block">Real Goodness</span>
          </h1>
          <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
            Every bottle and curated hamper is 100% cold-pressed from whole
            Ghanaian fruit with zero added sugar and zero added water. Order
            directly via WhatsApp or phone for same-day chilled Accra dispatch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={buildWhatsAppUrl(
              "Hello BRIELLE JUICI PRESS, I would like to place an order from your Products page."
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="shine inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] hover:bg-neutral-200 sm:text-sm"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Order on WhatsApp</span>
          </a>
          <Link
            href="/delivery"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold text-white hover:border-white/40 hover:bg-white/5 sm:text-sm"
          >
            <span>Delivery &amp; Bulk Rates</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      <ProductsCatalog />
    </main>
  );
}
