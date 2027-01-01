import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl, type SiteContent } from "@/lib/content-schema";
import type { AdminState } from "@/lib/admin-state";

export function WhatsAppFab({ content, adminState }: { content: SiteContent; adminState?: AdminState }) {
  const message =
    adminState?.social.whatsappDefaultMessage?.trim() ||
    `Hello ${content.brand.brandName}, I would like to order cold-pressed juice or inquire about a festive box.`;
  return (
    <a
      href={buildWhatsAppUrl(content.contact.whatsappNumber, message)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Order or chat with ${content.brand.brandName} on WhatsApp`}
      className="fixed bottom-5 right-4 z-40 inline-flex min-h-[44px] items-center gap-2.5 rounded-full border border-white/20 bg-[#0b0b0b]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-[0_14px_34px_-10px_rgba(0,0,0,0.95)] backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 hover:border-white/45 hover:bg-[#161616] md:bottom-6 md:right-6"
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-lime-400 opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-lime-400" />
      </span>
      <MessageCircle className="h-4 w-4" aria-hidden="true" />
      <span className="hidden sm:inline">{content.brand.whatsappFabLabel}</span>
    </a>
  );
}
