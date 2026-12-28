import { SITE_CONFIG } from "@/data/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-white/5 bg-[#050508] pt-8 pb-20 text-xs text-neutral-500">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 sm:flex-row sm:px-6 lg:px-8">
        <p>© 2026 {SITE_CONFIG.brandName}. Accra, Ghana. All rights reserved.</p>
        <p>Zero added sugar · Zero added water · Pressed daily</p>
      </div>
    </footer>
  );
}
