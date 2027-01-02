import type { Metadata } from "next";
import Link from "next/link";
import { Fragment } from "react";
import {
  ArrowRight,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Snowflake,
  Truck,
} from "lucide-react";
import { SITE_URL } from "@/data/site";
import { buildWhatsAppUrl, interpolateContent } from "@/lib/content-schema";
import { getSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    title: content.seo.deliveryTitle,
    description: content.seo.deliveryDescription,
    alternates: { canonical: `${SITE_URL}/delivery` },
    openGraph: {
      title: content.seo.deliveryTitle,
      description: content.seo.deliveryDescription,
      url: `${SITE_URL}/delivery`,
    },
  };
}

export default async function DeliveryPage() {
  const content = await getSiteContent();
  const delivery = content.deliveryPage;
  const deliveryFaqs = content.faqs.filter((faq) => faq.showOnDeliveryPage);
  const t = (value: string) => interpolateContent(value, content);
  const order = (delivery.sectionOrder?.length ? delivery.sectionOrder : ["intro","steps","channels","rates","comparison","storage","faq","cta"]).filter((id)=> (delivery.sections as any)?.[id]?.enabled !== false);

  const blocks: Record<string, React.ReactNode> = {
    intro: (
      <section className="mx-auto max-w-3xl space-y-4 text-center">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
          {delivery.eyebrow}
        </span>
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
          {delivery.headingLine1}
          <span className="text-shiny mt-1 block">{delivery.headingLine2}</span>
        </h1>
        <p className="text-base leading-relaxed text-neutral-400 sm:text-lg">
          {delivery.intro}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like to place a juice order for ${content.location.city} delivery.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="shine inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] hover:bg-neutral-200"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>{delivery.whatsappCtaLabel}</span>
          </a>
          <a
            href={`tel:${content.contact.internationalPhone}`}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
          >
            <Phone className="h-4 w-4 text-lime-400" aria-hidden="true" />
            <span>{delivery.callCtaLabel} {content.contact.primaryPhone}</span>
          </a>
        </div>
      </section>
    ),
    steps: (
      <section aria-labelledby="how-to-order-heading" className="space-y-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            {delivery.orderStepsEyebrow}
          </p>
          <h2
            id="how-to-order-heading"
            className="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
          >
            {delivery.orderStepsHeading}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {delivery.orderingSteps.map((item) => (
            <div
              key={item.step}
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6 transition-colors hover:border-white/25"
            >
              <span className="font-mono-label inline-flex rounded-full border border-lime-400/30 bg-lime-400/10 px-3 py-1 text-xs font-bold text-lime-400">
                Step {item.step}
              </span>
              <h3 className="mt-4 text-lg font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {t(item.description)}
              </p>
            </div>
          ))}
        </div>

      </section>
    ),
    channels: (
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0b] p-5 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like to place an order.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-lime-400/40"
          >
            <MessageCircle className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">{delivery.whatsappChannelLabel}</p>
              <p className="text-[11px] text-neutral-400">{t(delivery.whatsappChannelNote)}</p>
            </div>
          </a>
          <a
            href={`tel:${content.contact.internationalPhone}`}
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <Phone className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">{delivery.phoneChannelLabel}</p>
              <p className="text-[11px] text-neutral-400">
                {content.contact.primaryPhone} / {content.contact.secondaryPhone}
              </p>
            </div>
          </a>
          <a
            href={`mailto:${content.contact.email}`}
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <Mail className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">{delivery.emailChannelLabel}</p>
              <p className="text-[11px] text-neutral-400">{content.contact.email}</p>
            </div>
          </a>
          <Link
            href="/contact"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <MapPin className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">{delivery.pickupChannelLabel}</p>
              <p className="text-[11px] text-neutral-400">{t(delivery.pickupChannelNote)}</p>
            </div>
          </Link>
      </div>
    ),
    rates: (
      <>
      {/* Policy Cards / Rates */}
      <section aria-label="Delivery overview" className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-white">{delivery.hoursCardTitle}</h2>
          <p className="text-sm leading-relaxed text-neutral-400">
            {t(delivery.hoursCardBody)}
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-white">{delivery.ratesCardTitle}</h2>
          <p className="text-sm leading-relaxed text-neutral-400">
            {t(delivery.ratesCardBody)}
          </p>
        </div>
      </section>
      </>
    ),
    comparison: (
      <>
      {/* Package & Wholesale Comparison */}
      <section aria-labelledby="comparison-heading" className="space-y-6">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
              {delivery.comparisonEyebrow}
            </p>
            <h2
              id="comparison-heading"
              className="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
            >
              {delivery.comparisonHeading}
            </h2>
          </div>
          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like a custom wholesale or event quote.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-neutral-300"
          >
            <MessageCircle className="h-4 w-4 text-lime-400" aria-hidden="true" />
            <span>{delivery.quoteLinkLabel}</span>
          </a>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0b0b]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-neutral-400">
                <th className="px-5 py-4 font-semibold">Package / Option</th>
                <th className="px-5 py-4 font-semibold">Format &amp; Volume</th>
                <th className="px-5 py-4 font-semibold">Best Suited For</th>
                <th className="px-5 py-4 font-semibold">Price</th>
                <th className="px-5 py-4 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-neutral-300">
              {content.products.curatedBoxes
                .slice()
                .reverse()
                .map((box) => (
                  <tr key={box.id} className="transition-colors hover:bg-white/[0.03]">
                    <td className="px-5 py-4 font-bold text-white">{box.name}</td>
                    <td className="px-5 py-4">
                      {box.packSize}{" "}
                      <span className="text-xs text-neutral-500">({box.totalVolume})</span>
                    </td>
                    <td className="px-5 py-4 text-xs text-neutral-400">{box.occasion}</td>
                    <td className="px-5 py-4 font-bold text-white">{box.priceFormatted}</td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={buildWhatsAppUrl(
                          content.contact.whatsappNumber,
                          `Hello ${content.brand.brandName}, I would like to book ${box.name} (${box.packSize}, ${box.priceFormatted}).`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white hover:border-white/45 hover:bg-white/10"
                      >
                        <span>Book Box</span>
                      </a>
                    </td>
                  </tr>
                ))}
              <tr className="transition-colors hover:bg-white/[0.03]">
                <td className="px-5 py-4 font-bold text-white">{delivery.customRowName}</td>
                <td className="px-5 py-4">{delivery.customRowFormat}</td>
                <td className="px-5 py-4 text-xs text-neutral-400">{delivery.customRowSuitedFor}</td>
                <td className="px-5 py-4 font-bold text-white">{t(delivery.customRowPrice)}</td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-neutral-200"
                  >
                    <span>{delivery.customRowActionLabel}</span>
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
      </>
    ),
    storage: (
      <>
      {/* Storage & Serving Guide */}
      <section aria-labelledby="storage-heading" className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400">
            <Snowflake className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-400">
              {delivery.storageEyebrow}
            </p>
            <h2 id="storage-heading" className="text-2xl font-bold text-white">
              {delivery.storageHeading}
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {delivery.storageTips.map((tip) => (
            <div
              key={tip.title}
              className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h3 className="text-base font-bold text-white">{tip.title}</h3>
              <p className="text-xs leading-relaxed text-neutral-400 sm:text-sm">
                {t(tip.description)}
              </p>
            </div>
          ))}
        </div>
      </section>
      </>
    ),
    faq: (
      <>
      {/* Relevant Ordering FAQs */}
      <section aria-labelledby="delivery-faq-heading" className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            {delivery.faqEyebrow}
          </p>
          <h2 id="delivery-faq-heading" className="mt-1 text-2xl font-bold text-white">
            {delivery.faqHeading}
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {deliveryFaqs.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h3 className="text-sm font-bold text-white">{faq.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {t(faq.answer)}
              </p>
            </article>
          ))}
        </div>
      </section>
      </>
    ),
    cta: (
      <>
      {/* CTA */}
      <section className="rounded-3xl border border-white/15 bg-[#0b0b0b] p-8 text-center sm:p-10">
        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
          {delivery.ctaHeading}
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-neutral-400">
          {delivery.ctaDescription}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <Link
            href="/contact"
            className="shine inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black hover:bg-neutral-200"
          >
            <span>{delivery.ctaPrimaryLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 px-7 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
          >
            <span>{delivery.ctaSecondaryLabel}</span>
          </Link>
        </div>
      </section>
      </>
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
