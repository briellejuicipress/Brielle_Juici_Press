import type { Metadata } from "next";
import { Fragment } from "react";
import { Clock, Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { SITE_URL } from "@/data/site";
import { buildWhatsAppUrl, interpolateContent } from "@/lib/content-schema";
import { getSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSiteContent();
  return {
    title: content.seo.contactTitle,
    description: content.seo.contactDescription,
    alternates: { canonical: `${SITE_URL}/contact` },
    openGraph: {
      title: content.seo.contactTitle,
      description: content.seo.contactDescription,
      url: `${SITE_URL}/contact`,
    },
  };
}

export default async function ContactPage() {
  const content = await getSiteContent();
  const contact = content.contactPage;
  const t = (value: string) => interpolateContent(value, content);
  const order = (contact.sectionOrder?.length ? contact.sectionOrder : ["intro","details","faqs"]).filter((id)=> (contact.sections as any)?.[id]?.enabled !== false);

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: content.faqs.map((item) => ({
      "@type": "Question",
      name: t(item.question),
      acceptedAnswer: {
        "@type": "Answer",
        text: t(item.answer),
      },
    })),
  };

  const blocks: Record<string, React.ReactNode> = {
    intro: (
      <section className="mx-auto max-w-2xl space-y-3 text-center">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
          {contact.eyebrow}
        </span>
        <h1 className="text-4xl font-extrabold text-white sm:text-5xl">
          {contact.heading}
        </h1>
        <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
          {contact.intro}
        </p>
      </section>
    ),
    details: (
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <MapPin className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-white">{contact.locationCardTitle}</h2>
          <p className="text-sm leading-relaxed text-neutral-400">
            {content.location.fullAddress}
          </p>
          <p className="text-xs text-lime-400">
            Service Coverage: {content.delivery.coverage}
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <Phone className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-white">{contact.phoneCardTitle}</h2>
          <p className="text-sm text-neutral-300">
            <a
              href={`tel:${content.contact.internationalPhone}`}
              className="hover:underline"
            >
              {content.contact.primaryPhone}
            </a>
            <span className="mx-2 text-neutral-600">/</span>
            <a
              href={`tel:+233${content.contact.secondaryPhone.replace(/^\+?0/, "")}`}
              className="hover:underline"
            >
              {content.contact.secondaryPhone}
            </a>
          </p>
          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like to ask about an order.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-bold text-lime-400 hover:underline"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Chat directly on WhatsApp</span>
          </a>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-white">{contact.emailCardTitle}</h2>
          <p className="text-sm text-neutral-300">
            <a href={`mailto:${content.contact.email}`} className="hover:underline">
              {content.contact.email}
            </a>
          </p>
          <p className="text-xs text-neutral-400">{contact.emailNote}</p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-base font-bold text-white">{contact.hoursCardTitle}</h2>
          <p className="text-sm text-neutral-300">{content.hours.summary}</p>
          <p className="border-t border-white/8 pt-3 text-xs text-neutral-500">
            {t(contact.hoursNote)}
          </p>
        </div>
      </section>
    ),
    faqs: (
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-white/10 pt-14"
      >
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-lime-400">
            {contact.faqEyebrow}
          </p>
          <h2
            id="faq-heading"
            className="mt-2 text-3xl font-extrabold text-white"
          >
            {contact.faqHeading}
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {content.faqs.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h3 className="text-sm font-bold text-white">{t(faq.question)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {t(faq.answer)}
              </p>
            </article>
          ))}
        </div>
      </section>
    ),
  };

  return (
    <main className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
      {order.map((id) => {
        const block = blocks[id];
        return block ? <Fragment key={id}>{block}</Fragment> : null;
      })}
    </main>
  );
}
