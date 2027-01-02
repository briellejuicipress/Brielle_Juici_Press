import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { ProductsCatalog } from "@/components/ProductsCatalog";
import { SITE_URL } from "@/data/site";
import { buildWhatsAppUrl } from "@/lib/content-schema";
import { getSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    title: content.seo.productsTitle,
    description: content.seo.productsDescription,
    alternates: { canonical: `${SITE_URL}/products` },
    openGraph: {
      title: content.seo.productsTitle,
      description: content.seo.productsDescription,
      url: `${SITE_URL}/products`,
    },
  };
}

export default async function ProductsPage() {
  const content = await getSiteContent();
  const products = content.products;
  const order = (products.sectionOrder?.length ? products.sectionOrder : ["intro","boxes","blends","trust"]).filter((id)=> (products.sections as any)?.[id]?.enabled !== false);

  const catalogJsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${content.brand.brandName} Product Catalog`,
    numberOfItems: products.curatedBoxes.length,
    itemListElement: products.curatedBoxes.map((box, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: box.name,
      url: `${SITE_URL}/products#${box.slug}`,
    })),
  };

  const blocks: Record<string, React.ReactNode> = {
    intro: (
      <div className="relative flex flex-col justify-between gap-6 border-b border-white/10 pb-8 lg:flex-row lg:items-end">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            {products.eyebrow}
          </span>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
            {products.headingLine1}{" "}
            <span className="text-shiny inline-block">{products.headingLine2}</span>
          </h1>
          <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
            {products.intro}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like to place an order from your Products page.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="shine inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] hover:bg-neutral-200 sm:text-sm"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{products.whatsappCtaLabel}</span>
          </a>
          <Link
            href="/delivery"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-xs font-semibold text-white hover:border-white/40 hover:bg-white/5 sm:text-sm"
          >
            <span>{products.deliveryLinkLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    ),
    boxes: <ProductsCatalog content={content} showBoxes showBlends={false} showIntro={false} showTrust={false} />,
    blends: <ProductsCatalog content={content} showBoxes={false} showBlends showIntro={false} showTrust={false} />,
    trust: <ProductsCatalog content={content} showBoxes={false} showBlends={false} showIntro={false} showTrust />,
  };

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

      {order.map((id) => {
        const block = blocks[id];
        return block ? <Fragment key={id}>{block}</Fragment> : null;
      })}
    </main>
  );
}
