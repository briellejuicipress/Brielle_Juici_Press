import type { SiteContent } from "@/lib/content-schema";
import type { AdminState } from "@/lib/admin-state";

export function SiteFooter({ content, adminState }: { content: SiteContent; adminState?: AdminState }) {
  const links = (adminState?.social.profiles ?? []).filter((p) => p.active && p.url && p.platform !== "whatsapp");
  return (
    <footer className="border-t border-white/5 bg-[#050508] pt-8 pb-20 text-xs text-neutral-500">
      <div className="mx-auto max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
        {links.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-neutral-400 sm:justify-between">
            <span className="text-[11px] uppercase tracking-[0.16em] text-neutral-500">Follow</span>
            <div className="flex flex-wrap items-center gap-4">
              {links.map((p) => (
                <a key={p.id} href={p.url} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                  {p.platform === "x" ? "X" : p.platform.charAt(0).toUpperCase() + p.platform.slice(1)}
                </a>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col items-center justify-between gap-2 sm:flex-row">
          <p>
            c {new Date().getFullYear()} {content.brand.brandName}. {content.location.city},{" "}
            {content.location.country}. All rights reserved.
          </p>
          <p>{content.brand.footerLine}</p>
        </div>
      </div>
    </footer>
  );
}
