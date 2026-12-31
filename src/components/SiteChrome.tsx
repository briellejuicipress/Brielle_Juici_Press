"use client";

import { usePathname } from "next/navigation";
import { SITE_URL } from "@/data/site";
import type { SiteContent } from "@/lib/content-schema";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { WhatsAppFab } from "./WhatsAppFab";

function to24Hour(value: string, fallback: string): string {
  const match = value.match(/(\d{1,2}):(\d{2})\s*(am|pm)/i);
  if (!match) return fallback;
  let hour = Number(match[1]) % 12;
  if (match[3].toLowerCase() === "pm") hour += 12;
  return `${String(hour).padStart(2, "0")}:${match[2]}`;
}

function buildOrganizationJsonLd(content: SiteContent) {
  const absolute = (path: string) =>
    path.startsWith("http") ? path : `${SITE_URL}${path}`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: content.brand.brandName,
        url: SITE_URL,
        description: content.brand.description,
        logo: {
          "@type": "ImageObject",
          url: absolute(content.images.logo),
        },
        email: content.contact.email,
        telephone: content.contact.internationalPhone,
      },
      {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}/#localbusiness`,
        name: content.brand.brandName,
        description: content.brand.description,
        url: SITE_URL,
        image: absolute(content.images.royalBox),
        telephone: content.contact.internationalPhone,
        email: content.contact.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: content.location.street,
          addressLocality: content.location.city,
          addressRegion: content.location.region,
          addressCountry: content.location.countryCode,
        },
        openingHoursSpecification: [
          {
            "@type": "OpeningHoursSpecification",
            dayOfWeek: [
              "Monday",
              "Tuesday",
              "Wednesday",
              "Thursday",
              "Friday",
              "Saturday",
              "Sunday",
            ],
            opens: to24Hour(content.hours.time, "08:00"),
            closes: to24Hour(content.hours.time.split("-")[1] ?? "", "20:00"),
          },
        ],
      },
    ],
  };
}

export function SiteChrome({
  content,
  children,
}: {
  content: SiteContent;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return <>{children}</>;
  }

  const organizationJsonLd = buildOrganizationJsonLd(content);

  return (
    <div className="flex min-h-dvh flex-col bg-[#050508] text-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-black focus:shadow-lg"
      >
        Skip to main content
      </a>
      <SiteHeader content={content} />
      <div id="main-content" className="flex-1">
        {children}
      </div>
      <SiteFooter content={content} />
      <WhatsAppFab content={content} />
    </div>
  );
}
