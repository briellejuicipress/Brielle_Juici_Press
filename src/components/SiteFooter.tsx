import type { SiteContent } from "@/lib/content-schema";

export function SiteFooter({ content }: { content: SiteContent }) {
  return (
    <footer className="border-t border-white/5 bg-[#050508] pt-8 pb-20 text-xs text-neutral-500">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
        <p>
          © {new Date().getFullYear()} {content.brand.brandName}. {content.location.city},{" "}
          {content.location.country}. All rights reserved.
        </p>
        <p>{content.brand.footerLine}</p>
      </div>
    </footer>
  );
}
