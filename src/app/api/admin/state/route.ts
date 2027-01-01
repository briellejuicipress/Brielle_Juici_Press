import { NextResponse } from "next/server";
import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";
import { isContentStoreConfigured } from "@/lib/content-schema";
import { appendActivity, getAdminState, saveAdminState } from "@/lib/admin-state-store";
import { adminStateSchema } from "@/lib/admin-state";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await requireAdminSession();
  if (denied) return denied;
  const state = await getAdminState();
  return adminJson({ ok: true, state, storeConfigured: isContentStoreConfigured() });
}

export async function PUT(request: Request) {
  const denied = await requireAdminSession();
  if (denied) return denied;
  if (!isSameOrigin(request)) return adminJson({ ok: false, error: "Cross-origin request blocked." }, 403);
  if (!isContentStoreConfigured()) {
    return adminJson({ ok: false, error: "No content store is connected. Configure CONTENT_BLOB_READ_WRITE_TOKEN first." }, 503);
  }
  const body = (await request.json().catch(() => null)) as { state?: unknown; activity?: { area: string; message: string; kind?: "publish"|"content"|"media"|"operations"|"settings"|"system" } } | null;
  if (!body?.state) return adminJson({ ok: false, error: "Missing admin state payload." }, 400);
  try {
    const parsed = adminStateSchema.parse(body.state);
    const withActivity = body.activity ? appendActivity(parsed, { area: body.activity.area, message: body.activity.message, kind: body.activity.kind ?? "operations" }) : parsed;
    const saved = await saveAdminState(withActivity);
    return adminJson({ ok: true, state: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to save admin state.";
    return adminJson({ ok: false, error: message }, 400);
  }
}
