import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";
import {
  ContentStoreUnavailableError,
  getContentHistory,
  getDraftSiteContent,
  getPublishedSiteContent,
  publishSiteContent,
} from "@/lib/content-store";
import { isContentStoreConfigured, MAX_JSON_BYTES } from "@/lib/content-schema";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminSession();
  if (denied) return denied;

  const [draft, published, history] = await Promise.all([getDraftSiteContent(), getPublishedSiteContent(), getContentHistory()]);
  return adminJson({
    ok: true,
    content: draft ?? published,
    published,
    draftExists: Boolean(draft),
    history,
    storeConfigured: isContentStoreConfigured(),
  });
}

export async function PUT(request: Request) {
  const denied = await requireAdminSession();
  if (denied) return denied;
  if (!isSameOrigin(request)) return adminJson({ ok: false, error: "Cross-origin request blocked." }, 403);
  if (!isContentStoreConfigured()) {
    return adminJson(
      {
        ok: false,
        error: "No content store is connected. Configure CONTENT_BLOB_READ_WRITE_TOKEN first.",
      },
      503
    );
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_JSON_BYTES) {
    return adminJson({ ok: false, error: "Content payload is too large." }, 413);
  }

  let input: unknown;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_JSON_BYTES) {
      return adminJson({ ok: false, error: "Content payload is too large." }, 413);
    }
    input = JSON.parse(raw);
  } catch {
    return adminJson({ ok: false, error: "Invalid JSON payload." }, 400);
  }

  try {
    const result = await publishSiteContent(input);
    return adminJson({ ok: true, ...result });
  } catch (error) {
    if (error instanceof ContentStoreUnavailableError) {
      return adminJson({ ok: false, error: error.message }, 503);
    }
    const message = error instanceof Error ? error.message : "Unable to save content.";
    return adminJson({ ok: false, error: message }, 400);
  }
}
