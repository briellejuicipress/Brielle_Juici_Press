import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, AlertTriangle, FileText } from 'lucide-react';
import { Navbar } from '@/components/marketing/Navbar';
import { buildPageMetadata, SITE_INFO } from '@/lib/seo/site-config';

export const metadata: Metadata = buildPageMetadata({
  title: 'Terms of Service',
  description:
    'Terms of Service governing customer accounts, cold-pressed juice orders, Accra delivery, and payments on BRIELLE JUICI PRESS.',
  canonicalPath: '/terms-of-service',
  keywords: ['BRIELLE JUICI PRESS terms of service', 'juice delivery terms Accra'],
});

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen bg-[#040906] text-white selection:bg-[#84cc16] selection:text-black">
      <Navbar />

      <main className="mx-auto max-w-3xl space-y-8 px-4 py-10 pb-[calc(6.75rem+env(safe-area-inset-bottom))] sm:px-6 md:pb-16">
        <div className="space-y-4">
          <Link
            href="/"
            className="cta-base inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-4 text-xs font-semibold text-neutral-200 transition hover:border-[#84cc16]/40 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#84cc16]/25 bg-[#84cc16]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#a3e635]">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Legal Terms</span>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Terms of Service
            </h1>
            <p className="text-xs text-neutral-400">
              {SITE_INFO.brandName} · {SITE_INFO.address.streetAddress}, {SITE_INFO.address.city},{' '}
              {SITE_INFO.address.country}
            </p>
          </div>
        </div>

        <aside
          aria-label="Owner review notice"
          className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-bold uppercase tracking-wider text-amber-200">
              Owner &amp; Legal Review Required
            </p>
            <p className="text-amber-100/90">
              This page establishes the Terms of Service structure aligned with the storefront&apos;s
              ordering and authentication flows. Sections marked{' '}
              <strong>[Owner Review Required]</strong> must be verified and finalized by the
              business owner and legal counsel.
            </p>
          </div>
        </aside>

        <article className="space-y-6 rounded-3xl border border-white/10 bg-[#07110a]/90 p-5 text-sm leading-relaxed text-neutral-300 sm:p-8">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">1. Using Your Customer Account</h2>
            <p>
              By signing in or creating a customer account on {SITE_INFO.brandName}, you agree to
              provide accurate contact and delivery information and to protect access to your login
              credentials and linked social accounts. You are responsible for orders placed under
              your authenticated session.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">2. Products, Pricing &amp; Availability</h2>
            <p>
              Catalog availability, bottle pack options, promotional discounts, and delivery fees are
              calculated server-side in Ghanaian Cedis (GHS) at checkout. Because our cold-pressed
              beverages are prepared in small chilled batches, item stock levels may change prior to
              order confirmation.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">3. Payments &amp; Order Processing</h2>
            <p>
              Checkout currently supports MTN Mobile Money payment requests (approved directly on
              your handset) and Cash on Delivery where eligible. Orders submitted via MTN Mobile
              Money remain pending payment verification until confirmed by the payment gateway.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">
                4. Delivery Windows, Cancellations &amp; Perishable Goods Policy
              </h2>
              <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Owner Review Required
              </span>
            </div>
            <p>
              <strong>[Owner Review Required]</strong> Define specific Accra &amp; Greater Accra
              delivery SLAs, missed-delivery re-dispatch fees, order cancellation cutoff rules (beyond
              pre-dispatch status cancellation in My Orders), cold-storage handling instructions,
              allergen disclaimers, and refund eligibility criteria for fresh perishable beverages.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">
                5. Governing Law, Liability &amp; Disputes
              </h2>
              <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Owner Review Required
              </span>
            </div>
            <p>
              <strong>[Owner Review Required]</strong> Confirm governing jurisdiction (e.g., Laws of
              the Republic of Ghana), limitation of liability terms, intellectual property notices for
              the BRIELLE JUICI PRESS brand, and formal customer dispute resolution procedures.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">6. Support &amp; Inquiries</h2>
            <p>
              Questions regarding an order or these terms may be sent to{' '}
              <a
                href={`mailto:${SITE_INFO.email}`}
                className="font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
              >
                {SITE_INFO.email}
              </a>{' '}
              or via our{' '}
              <Link
                href="/contact"
                className="font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
              >
                Contact page
              </Link>{' '}
              during operating hours ({SITE_INFO.hoursDisplay}).
            </p>
          </section>
        </article>

        <nav
          aria-label="Legal navigation"
          className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-neutral-400"
        >
          <Link
            href="/privacy-policy"
            className="inline-flex min-h-[44px] items-center font-semibold text-[#a3e635] underline underline-offset-4 hover:text-white"
          >
            Read Privacy Policy
          </Link>
          <span className="font-medium text-neutral-200">Terms of Service (Current)</span>
        </nav>
      </main>
    </div>
  );
}
