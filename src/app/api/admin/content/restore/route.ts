import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";
import { ContentStoreUnavailableError, restoreContentSnapshot } from "@/lib/content-store";
import { isContentStoreConfigured } from "@/lib/content-schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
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

  const body = (await request.json().catch(() => ({}))) as { pathname?: string };
  if (!body.pathname) {
    return adminJson({ ok: false, error: "Choose a version to restore." }, 400);
  }

  try {
    const result = await restoreContentSnapshot(body.pathname);
    return adminJson({ ok: true, ...result });
  } catch (error) {
    if (error instanceof ContentStoreUnavailableError) {
      return adminJson({ ok: false, error: error.message }, 503);
    }
    const message = error instanceof Error ? error.message : "Unable to restore that version.";
    return adminJson({ ok: false, error: message }, 400);
  }
}
