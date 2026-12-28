import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { buildWhatsAppUrl, SITE_CONFIG } from "@/data/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-[#050508] pt-12 pb-20 text-sm text-neutral-400">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
          <div className="flex flex-col items-center gap-1 md:items-start">
            <div className="flex items-center gap-3">
              <span className="text-base font-bold tracking-[0.2em] text-white">
                {SITE_CONFIG.shortName}
              </span>
              <span className="text-xs font-bold tracking-wider text-neutral-300">
                — {SITE_CONFIG.subMark}
              </span>
            </div>
            <p className="text-xs text-neutral-500">
              {SITE_CONFIG.tagline} 100% cold-pressed fruit juices in Accra, Ghana.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-neutral-400 md:justify-end"
          >
            {SITE_CONFIG.navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap px-1 transition-colors hover:text-white"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="grid grid-cols-1 gap-4 border-t border-white/5 pt-6 text-xs text-neutral-400 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
            <span>{SITE_CONFIG.location.fullAddress}</span>
          </div>
          <div className="flex items-start gap-2.5">
            <Phone className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
            <div>
              <a
                href={`tel:${SITE_CONFIG.contact.internationalPhone}`}
                className="hover:text-white transition-colors"
              >
                {SITE_CONFIG.contact.primaryPhone}
              </a>
              <span className="mx-1.5 text-neutral-600">/</span>
              <a
                href={`tel:+233${SITE_CONFIG.contact.secondaryPhone.slice(1)}`}
                className="hover:text-white transition-colors"
              >
                {SITE_CONFIG.contact.secondaryPhone}
              </a>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
            <a
              href={`mailto:${SITE_CONFIG.contact.email}`}
              className="hover:text-white transition-colors"
            >
              {SITE_CONFIG.contact.email}
            </a>
          </div>
          <div className="flex items-start gap-2.5">
            <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-lime-400" aria-hidden="true" />
            <a
              href={buildWhatsAppUrl(
                "Hello BRIELLE JUICI PRESS, I would like to ask about your cold-pressed juices."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-neutral-300 hover:text-white transition-colors"
            >
              WhatsApp Orders ({SITE_CONFIG.hours.summary})
            </a>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-white/5 pt-6 text-xs text-neutral-500 sm:flex-row">
          <p>© 2026 {SITE_CONFIG.brandName}. Accra, Ghana. All rights reserved.</p>
          <p>Zero added sugar · Zero added water · Pressed daily</p>
        </div>
      </div>
    </footer>
  );
}
