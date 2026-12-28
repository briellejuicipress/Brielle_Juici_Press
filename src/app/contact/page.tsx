import type { Metadata } from "next";
import { Clock, Mail, MapPin, MessageSquare, Phone } from "lucide-react";
import { ContactInquiryForm } from "@/components/ContactInquiryForm";
import { FAQS } from "@/data/products";
import { buildWhatsAppUrl, SITE_CONFIG, SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "Contact Us, Accra Location & FAQs",
  description:
    "Contact BRIELLE JUICI PRESS at Janelle Apartment, Adjei-Kojo, Accra, Ghana. Open Monday to Sunday 8:00am – 8:00pm. Call or WhatsApp 0593953835 / 0248021918.",
  alternates: { canonical: `${SITE_URL}/contact` },
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default function ContactPage() {
  return (
    <main className="mx-auto max-w-7xl space-y-14 px-4 py-12 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Header */}
      <section className="mx-auto max-w-2xl space-y-3 text-center">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
          Reach Out To Us
        </span>
        <h1 className="text-4xl font-extrabold text-white sm:text-5xl">
          Get in Touch
        </h1>
        <p className="text-sm leading-relaxed text-neutral-400 sm:text-base">
          Questions about daily Accra juice delivery, festive gift boxes,
          corporate subscriptions, or event catering? Connect with our Adjei-Kojo
          pressery team directly.
        </p>
      </section>

      {/* Contact Cards + Inquiry Form */}
      <section className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
              <MapPin className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">
              Pressery &amp; Service Area
            </h2>
            <p className="text-sm leading-relaxed text-neutral-400">
              {SITE_CONFIG.location.fullAddress}
            </p>
            <p className="text-xs text-lime-400">
              Service Coverage: {SITE_CONFIG.delivery.coverage}
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white">
              <Phone className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="text-base font-bold text-white">
              Phone &amp; WhatsApp Orders
            </h2>
            <p className="text-sm text-neutral-300">
              <a
                href={`tel:${SITE_CONFIG.contact.internationalPhone}`}
                className="hover:underline"
              >
                {SITE_CONFIG.contact.primaryPhone}
              </a>
              <span className="mx-2 text-neutral-600">/</span>
              <a
                href={`tel:+233${SITE_CONFIG.contact.secondaryPhone.slice(1)}`}
                className="hover:underline"
              >
                {SITE_CONFIG.contact.secondaryPhone}
              </a>
            </p>
            <a
              href={buildWhatsAppUrl(
                "Hello BRIELLE JUICI PRESS, I would like to ask about an order."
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
            <h2 className="text-base font-bold text-white">Email &amp; Hours</h2>
            <p className="text-sm text-neutral-300">
              <a
                href={`mailto:${SITE_CONFIG.contact.email}`}
                className="hover:underline"
              >
                {SITE_CONFIG.contact.email}
              </a>
            </p>
            <p className="flex items-center gap-2 text-xs text-neutral-400">
              <Clock className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
              <span>{SITE_CONFIG.hours.summary}</span>
            </p>
            <p className="border-t border-white/8 pt-3 text-xs text-neutral-500">
              Direct Messaging: Official WhatsApp Business ({SITE_CONFIG.contact.primaryPhone}) is our active social and instant-order channel.
            </p>
          </div>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#0b0b0b] p-6 sm:p-8 lg:col-span-7">
          <div className="mb-6 space-y-1">
            <h2 className="text-xl font-bold text-white">
              Send Us a Direct Message
            </h2>
            <p className="text-xs text-neutral-400">
              Compose your inquiry below and dispatch it straight to our
              WhatsApp order desk or email inbox.
            </p>
          </div>
          <ContactInquiryForm />
        </div>
      </section>

      {/* FAQs */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="border-t border-white/10 pt-14"
      >
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-lime-400">
            Frequently Asked Questions
          </p>
          <h2
            id="faq-heading"
            className="mt-2 text-3xl font-extrabold text-white"
          >
            Ordering, Delivery &amp; Ingredient Answers
          </h2>
        </div>

        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {FAQS.map((faq) => (
            <article
              key={faq.question}
              className="rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h3 className="text-sm font-bold text-white">{faq.question}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                {faq.answer}
              </p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
