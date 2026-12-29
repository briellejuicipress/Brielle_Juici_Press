import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, AlertTriangle, Shield } from 'lucide-react';
import { Navbar } from '@/components/marketing/Navbar';
import { buildPageMetadata, SITE_INFO } from '@/lib/seo/site-config';

export const metadata: Metadata = buildPageMetadata({
  title: 'Privacy Policy',
  description:
    'Privacy Policy describing how BRIELLE JUICI PRESS collects, stores, and handles customer account, delivery, and payment information.',
  canonicalPath: '/privacy-policy',
  keywords: ['BRIELLE JUICI PRESS privacy policy', 'customer data policy Accra Ghana'],
});

export default function PrivacyPolicyPage() {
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
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Legal Notice</span>
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Privacy Policy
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
              This document reflects the application&apos;s technical data flows and placeholder
              policy structure. Sections marked <strong>[Owner Review Required]</strong> must be
              reviewed, completed, and approved by the business owner and qualified legal counsel
              before commercial reliance.
            </p>
          </div>
        </aside>

        <article className="space-y-6 rounded-3xl border border-white/10 bg-[#07110a]/90 p-5 text-sm leading-relaxed text-neutral-300 sm:p-8">
          <section className="space-y-2">
            <h2 className="text-lg font-bold text-white">1. Information We Collect in This Application</h2>
            <p>
              When you create an account, sign in, or place an order with {SITE_INFO.brandName}, the
              application stores and processes the details you provide:
            </p>
            <ul className="list-disc space-y-1.5 pl-5 text-neutral-300">
              <li>
                <strong className="text-white">Account &amp; Profile Details:</strong> Name, email
                address, phone number, and optional profile avatar URL retrieved during email
                registration or social sign-in (when enabled).
              </li>
              <li>
                <strong className="text-white">Delivery Addresses:</strong> Recipient names, phone
                numbers, street addresses, neighborhood/area, and delivery instructions saved in your
                customer address book.
              </li>
              <li>
                <strong className="text-white">Orders &amp; Payment References:</strong> Items
                ordered, order totals, delivery status, and payment transaction references for MTN
                Mobile Money or Cash on Delivery orders. Your Mobile Money PIN or OTP is never
                collected or stored by this application.
              </li>
              <li>
                <strong className="text-white">Local Device Preferences:</strong> Cart items,
                wishlist items, notification preference toggles, and analytics consent choices may be
                stored in your browser&apos;s local storage.
              </li>
            </ul>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">2. Authentication &amp; Third-Party Sign-In</h2>
            <p>
              Customer authentication and session cookies are managed through Supabase Auth. If you
              choose to sign in or link an external provider (such as Google, Apple, or Facebook
              when configured by the business owner), we receive basic identity details authorized
              by that provider (such as your verified email address, display name, and avatar) to
              authenticate your session and connect your profile.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">3. Analytics &amp; Error Diagnostics</h2>
            <p>
              Optional Google Analytics measurement on public customer pages runs only when
              configured and only after you grant consent via the analytics preference banner. Error
              monitoring may collect scrubbed diagnostic metadata when enabled to maintain service
              reliability.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-white">
                4. Legal Basis, Retention &amp; Regulatory Disclosures
              </h2>
              <span className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Owner Review Required
              </span>
            </div>
            <p>
              <strong>[Owner Review Required]</strong> Specify the registered legal business entity
              name, statutory registration details, Data Protection Commission registration status
              under the Ghana Data Protection Act, 2012 (Act 843) or applicable local laws, exact
              order/tax record retention schedules after account deletion, and cross-border hosting
              disclosures for your cloud infrastructure providers.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">5. Account Controls &amp; Deletion</h2>
            <p>
              Signed-in customers can view and update profile details, manage saved addresses,
              configure multi-factor authentication, and request self-service account deletion from
              the{' '}
              <Link
                href="/account"
                className="font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
              >
                My Account
              </Link>{' '}
              page. As noted in the account deletion confirmation dialog, historical order and
              payment records may be retained with personal identity detached for accounting and
              record-keeping.
            </p>
          </section>

          <section className="space-y-2 border-t border-white/10 pt-5">
            <h2 className="text-lg font-bold text-white">6. Contact for Privacy Requests</h2>
            <p>
              For privacy questions or data requests, contact {SITE_INFO.brandName} at{' '}
              <a
                href={`mailto:${SITE_INFO.email}`}
                className="font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
              >
                {SITE_INFO.email}
              </a>{' '}
              or via phone/WhatsApp at 0593953835 / 0248021918, or visit our{' '}
              <Link
                href="/contact"
                className="font-medium text-[#a3e635] underline underline-offset-4 hover:text-white"
              >
                Contact page
              </Link>
              .
            </p>
          </section>
        </article>

        <nav
          aria-label="Legal navigation"
          className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4 text-xs text-neutral-400"
        >
          <span className="font-medium text-neutral-200">Privacy Policy (Current)</span>
          <Link
            href="/terms-of-service"
            className="inline-flex min-h-[44px] items-center font-semibold text-[#a3e635] underline underline-offset-4 hover:text-white"
          >
            Read Terms of Service
          </Link>
        </nav>
      </main>
    </div>
  );
}
