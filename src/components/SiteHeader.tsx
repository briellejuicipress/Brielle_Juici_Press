"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, MessageCircle, Phone, X } from "lucide-react";
import { buildWhatsAppUrl, type SiteContent } from "@/lib/content-schema";
import { BrandMark } from "./BrandMark";

export function SiteHeader({ content }: { content: SiteContent }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/5 bg-[#050508]/90 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="shrink-0 transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 rounded-lg p-1"
          aria-label={`${content.brand.brandName} Home`}
        >
          <BrandMark content={content} />
        </Link>

        <nav
          aria-label="Main navigation"
          className="hidden items-center gap-6 lg:gap-8 md:flex"
        >
          {content.navigation.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-active={active}
                className={`nav-underline py-1 text-sm tracking-wide transition-colors duration-300 ${
                  active
                    ? "font-semibold text-white"
                    : "font-medium text-neutral-400 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={`tel:${content.contact.internationalPhone}`}
            className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 text-neutral-300 transition-colors hover:border-white/30 hover:bg-white/5 hover:text-white lg:inline-flex"
            aria-label={`Call ${content.contact.primaryPhone}`}
            title={`Call ${content.contact.primaryPhone}`}
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
          </a>

          <a
            href={buildWhatsAppUrl(
              content.contact.whatsappNumber,
              `Hello ${content.brand.brandName}, I would like to place an order or make an inquiry.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="shine group hidden min-h-[42px] items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black shadow-[0_0_20px_rgba(255,255,255,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-neutral-200 hover:shadow-[0_0_28px_rgba(255,255,255,0.48)] sm:inline-flex lg:px-5 lg:text-sm"
          >
            <span>{content.brand.whatsappHeaderLabel}</span>
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/10 text-neutral-200 transition-colors hover:bg-white/5 md:hidden"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-white/10 bg-[#08080c] px-4 pb-6 pt-4 md:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col space-y-1">
            {content.navigation.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex min-h-[44px] items-center justify-between rounded-xl px-3.5 text-sm transition-colors ${
                    active
                      ? "bg-white/10 font-semibold text-white"
                      : "font-medium text-neutral-300 hover:bg-white/5"
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className="h-4 w-4 text-neutral-500" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
            <a
              href={`tel:${content.contact.internationalPhone}`}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/20 px-4 text-xs font-semibold text-white hover:bg-white/5"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Call {content.contact.primaryPhone}</span>
            </a>
            <a
              href={buildWhatsAppUrl(
                content.contact.whatsappNumber,
                `Hello ${content.brand.brandName}, I would like to inquire about cold-pressed juices.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-white px-4 text-xs font-bold text-black hover:bg-neutral-200"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
