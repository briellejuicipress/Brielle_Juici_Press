import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const denied = await requireAdminSession();
  if (denied) return denied;
  if (!isSameOrigin(request)) return adminJson({ ok: false, error: "Cross-origin request blocked." }, 403);
  const body = (await request.json().catch(() => ({}))) as { mode?: string };
  const mode = body.mode === "draft" ? "draft" : "live";
  const res = adminJson({ ok: true, mode });
  if (mode === "draft") {
    res.cookies.set("bjp_preview", "draft", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 4 });
  } else {
    res.cookies.set("bjp_preview", "", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  }
  return res;
}
