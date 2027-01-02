import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";
import { isContentStoreConfigured } from "@/lib/content-schema";
import { ContentStoreUnavailableError, getDraftSiteContent, getPublishedSiteContent, saveDraftSiteContent } from "@/lib/content-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminSession();
  if (denied) return denied;
  const [draft, published] = await Promise.all([getDraftSiteContent(), getPublishedSiteContent()]);
  return adminJson({ ok: true, content: draft ?? published, published, draftExists: Boolean(draft), storeConfigured: isContentStoreConfigured() });
}

export async function PUT(request: Request) {
  const denied = await requireAdminSession();
  if (denied) return denied;
  if (!isSameOrigin(request)) return adminJson({ ok: false, error: "Cross-origin request blocked." }, 403);
  if (!isContentStoreConfigured()) return adminJson({ ok: false, error: "No content store connected." }, 503);
  const input = await request.json().catch(() => null);
  if (!input) return adminJson({ ok: false, error: "Invalid JSON payload." }, 400);
  try {
    const result = await saveDraftSiteContent(input);
    return adminJson({ ok: true, ...result, draft: true });
  } catch (error) {
    if (error instanceof ContentStoreUnavailableError) return adminJson({ ok: false, error: error.message }, 503);
    const message = error instanceof Error ? error.message : "Unable to save draft.";
    return adminJson({ ok: false, error: message }, 400);
  }
}
