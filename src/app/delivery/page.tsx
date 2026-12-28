import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Snowflake,
  Truck,
} from "lucide-react";
import { CURATED_BOXES, FAQS, STORAGE_TIPS } from "@/data/products";
import { buildWhatsAppUrl, SITE_CONFIG, SITE_URL } from "@/data/site";

export const metadata: Metadata = {
  title: "Ordering, Accra Delivery & Wholesale",
  description:
    "How to order BRIELLE JUICI PRESS in Accra via WhatsApp, phone, or email. Daily delivery 8:00am–8:00pm (GH₵ 10 standard, free over GH₵ 150), MoMo/Cash payments, and FAQs.",
  alternates: { canonical: `${SITE_URL}/delivery` },
};

const ORDERING_STEPS = [
  {
    step: "01",
    title: "Select Your Juices or Festive Box",
    description:
      "Choose from our 3 curated hampers (THE FESTIVE BOX, THE GOLDEN BOX, or THE ROYAL BOX) or mix our 6 signature cold-pressed blends in 250ml, 350ml, or 500ml bottles.",
  },
  {
    step: "02",
    title: "Send Your Order Directly",
    description:
      `Message WhatsApp Business (${SITE_CONFIG.contact.primaryPhone}), call ${SITE_CONFIG.contact.primaryPhone} / ${SITE_CONFIG.contact.secondaryPhone}, email ${SITE_CONFIG.contact.email}, or submit our Contact inquiry form with your delivery landmark and preferred time.`,
  },
  {
    step: "03",
    title: "Pay & Receive Chilled Dispatch",
    description:
      "Settle via MTN Mobile Money (MoMo), Cash on Delivery on eligible orders, or corporate transfer/invoice. Your order travels cold daily between 8:00am and 8:00pm.",
  },
];

const DELIVERY_FAQS = FAQS.filter((_, idx) => [2, 3, 4, 5, 6].includes(idx));

export default function DeliveryPage() {
  return (
    <main className="mx-auto max-w-7xl space-y-16 px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <section className="mx-auto max-w-3xl space-y-4 text-center">
        <span className="text-xs font-bold uppercase tracking-[0.25em] text-lime-400">
          Ordering, Delivery &amp; Wholesale
        </span>
        <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
          Simple Direct Ordering.
          <span className="text-shiny mt-1 block">
            Chilled Across Accra.
          </span>
        </h1>
        <p className="text-base leading-relaxed text-neutral-400 sm:text-lg">
          Place single-bottle, festive box, or corporate wholesale orders directly
          through our verified WhatsApp, phone, or email desk — no account signup
          required.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <a
            href={buildWhatsAppUrl(
              "Hello BRIELLE JUICI PRESS, I would like to place a juice order for Accra delivery."
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="shine inline-flex min-h-[46px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] hover:bg-neutral-200"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Order on WhatsApp Now</span>
          </a>
          <a
            href={`tel:${SITE_CONFIG.contact.internationalPhone}`}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
          >
            <Phone className="h-4 w-4 text-lime-400" aria-hidden="true" />
            <span>Call {SITE_CONFIG.contact.primaryPhone}</span>
          </a>
        </div>
      </section>

      {/* How to Order Steps */}
      <section aria-labelledby="how-to-order-heading" className="space-y-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            How To Order
          </p>
          <h2
            id="how-to-order-heading"
            className="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
          >
            Three Steps From Press to Doorstep
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {ORDERING_STEPS.map((item) => (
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

        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-white/10 bg-[#0b0b0b] p-5 sm:grid-cols-2 lg:grid-cols-4">
          <a
            href={buildWhatsAppUrl(
              "Hello BRIELLE JUICI PRESS, I would like to place an order."
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-lime-400/40"
          >
            <MessageCircle className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">WhatsApp Business</p>
              <p className="text-[11px] text-neutral-400">0593953835 (Fastest)</p>
            </div>
          </a>
          <a
            href={`tel:${SITE_CONFIG.contact.internationalPhone}`}
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <Phone className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">Phone Order Desk</p>
              <p className="text-[11px] text-neutral-400">0593953835 / 0248021918</p>
            </div>
          </a>
          <a
            href={`mailto:${SITE_CONFIG.contact.email}`}
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <Mail className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">Email / Corporate</p>
              <p className="text-[11px] text-neutral-400">{SITE_CONFIG.contact.email}</p>
            </div>
          </a>
          <Link
            href="/contact"
            className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5 transition-colors hover:border-white/30"
          >
            <MapPin className="h-5 w-5 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-white">Adjei-Kojo Pickup</p>
              <p className="text-[11px] text-neutral-400">Janelle Apartment, Accra</p>
            </div>
          </Link>
        </div>
      </section>

      {/* 3 Policy Cards */}
      <section
        aria-label="Delivery and payment overview"
        className="grid grid-cols-1 gap-6 md:grid-cols-3"
      >
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-white">
            Daily Dispatch &amp; Pickup
          </h2>
          <p className="text-sm leading-relaxed text-neutral-400">
            Open <strong className="text-white">{SITE_CONFIG.hours.summary}</strong>.
            Dispatched chilled from {SITE_CONFIG.location.street},{" "}
            {SITE_CONFIG.location.city}, with local pickup available by request.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <Truck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-white">
            Accra Delivery Rates
          </h2>
          <p className="text-sm leading-relaxed text-neutral-400">
            Standard delivery across Greater Accra is{" "}
            <strong className="text-white">
              GH₵ {SITE_CONFIG.delivery.standardFeeGhs}
            </strong>
            . Orders above{" "}
            <strong className="text-white">
              GH₵ {SITE_CONFIG.delivery.freeThresholdGhs}
            </strong>{" "}
            receive complimentary Accra delivery.
          </p>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 text-white">
            <CreditCard className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-white">Accepted Payments</h2>
          <ul className="space-y-1 text-sm text-neutral-400">
            {SITE_CONFIG.delivery.paymentMethods.map((method) => (
              <li key={method}>• {method}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Package & Wholesale Comparison */}
      <section aria-labelledby="comparison-heading" className="space-y-6">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
              Package &amp; Wholesale Guide
            </p>
            <h2
              id="comparison-heading"
              className="mt-1 text-2xl font-extrabold text-white sm:text-3xl"
            >
              Choose the Right Volume for Your Occasion
            </h2>
          </div>
          <a
            href={buildWhatsAppUrl(
              "Hello BRIELLE JUICI PRESS, I would like a custom wholesale or event quote."
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-xs font-semibold text-white hover:text-neutral-300"
          >
            <MessageCircle className="h-4 w-4 text-lime-400" aria-hidden="true" />
            <span>Request Custom Event Quote on WhatsApp</span>
          </a>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0b0b]">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-neutral-400">
                <th className="px-5 py-4 font-semibold">Package / Option</th>
                <th className="px-5 py-4 font-semibold">Format &amp; Volume</th>
                <th className="px-5 py-4 font-semibold">Best Suited For</th>
                <th className="px-5 py-4 font-semibold">Price (GHS)</th>
                <th className="px-5 py-4 text-right font-semibold">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8 text-neutral-300">
              {CURATED_BOXES.slice()
                .reverse()
                .map((box) => (
                  <tr
                    key={box.id}
                    className="transition-colors hover:bg-white/[0.03]"
                  >
                    <td className="px-5 py-4 font-bold text-white">
                      {box.name}
                    </td>
                    <td className="px-5 py-4">
                      {box.packSize}{" "}
                      <span className="text-xs text-neutral-500">
                        ({box.totalVolume})
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs text-neutral-400">
                      {box.occasion}
                    </td>
                    <td className="px-5 py-4 font-bold text-white">
                      {box.priceFormatted}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <a
                        href={buildWhatsAppUrl(
                          `Hello BRIELLE JUICI PRESS, I would like to book ${box.name} (${box.packSize}, ${box.priceFormatted}).`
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
                <td className="px-5 py-4 font-bold text-white">
                  Custom Event &amp; Wholesale
                </td>
                <td className="px-5 py-4">250ml, 350ml, or 500ml Bottles</td>
                <td className="px-5 py-4 text-xs text-neutral-400">
                  Weddings, conferences, weekly office wellness &amp; retail
                </td>
                <td className="px-5 py-4 font-bold text-white">
                  From GH₵ 20 (250ml)
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href="/contact"
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-black hover:bg-neutral-200"
                  >
                    <span>Inquire</span>
                  </Link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Storage & Serving Guide */}
      <section aria-labelledby="storage-heading" className="space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-lime-400/15 text-lime-400">
            <Snowflake className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-lime-400">
              Peak Freshness Guide
            </p>
            <h2 id="storage-heading" className="text-2xl font-bold text-white">
              How to Store &amp; Serve Cold-Pressed Juice
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {STORAGE_TIPS.map((tip) => (
            <div
              key={tip.title}
              className="space-y-2.5 rounded-2xl border border-white/10 bg-[#0b0b0b] p-6"
            >
              <h3 className="text-base font-bold text-white">{tip.title}</h3>
              <p className="text-xs leading-relaxed text-neutral-400 sm:text-sm">
                {tip.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Relevant Ordering FAQs */}
      <section aria-labelledby="delivery-faq-heading" className="space-y-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-lime-400">
            Ordering FAQs
          </p>
          <h2 id="delivery-faq-heading" className="mt-1 text-2xl font-bold text-white">
            Common Questions Before You Order
          </h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {DELIVERY_FAQS.map((faq) => (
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

      {/* CTA */}
      <section className="rounded-3xl border border-white/15 bg-[#0b0b0b] p-8 text-center sm:p-10">
        <h2 className="text-2xl font-extrabold text-white sm:text-3xl">
          Ready to Schedule an Accra Delivery?
        </h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-neutral-400">
          Message our Adjei-Kojo dispatch desk with your bottle mix or package
          choice and preferred delivery window.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <Link
            href="/contact"
            className="shine inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-7 py-3 text-sm font-bold text-black hover:bg-neutral-200"
          >
            <span>Send Delivery Inquiry</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/products"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 px-7 py-3 text-sm font-semibold text-white hover:border-white/45 hover:bg-white/5"
          >
            <span>View Products</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
