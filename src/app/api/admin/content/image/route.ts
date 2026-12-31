import { adminJson, isSameOrigin, requireAdminSession } from "@/lib/admin-api";
import {
  ImageStoreUnavailableError,
  ImageUploadError,
  uploadSiteImage,
} from "@/lib/content-store";
import { isContentStoreConfigured, isImageStoreConfigured } from "@/lib/content-schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const denied = await requireAdminSession();
  if (denied) return denied;
  if (!isSameOrigin(request)) return adminJson({ ok: false, error: "Cross-origin request blocked." }, 403);
  if (!isContentStoreConfigured() || !isImageStoreConfigured()) {
    return adminJson(
      {
        ok: false,
        error:
          "Image uploads are not connected. Configure CONTENT_BLOB_READ_WRITE_TOKEN (private) and BLOB_READ_WRITE_TOKEN (public) first.",
      },
      503
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return adminJson({ ok: false, error: "Expected an image upload form." }, 400);
  }

  const slot = String(form.get("slot") ?? "");
  const file = form.get("file");
  if (!(file instanceof File)) {
    return adminJson({ ok: false, error: "Choose an image file to upload." }, 400);
  }

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const uploaded = await uploadSiteImage(slot, bytes, file.type);
    return adminJson({ ok: true, ...uploaded });
  } catch (error) {
    if (error instanceof ImageStoreUnavailableError) {
      return adminJson({ ok: false, error: error.message }, 503);
    }
    if (error instanceof ImageUploadError) {
      return adminJson({ ok: false, error: error.message }, 400);
    }
    console.error("Image upload failed:", error);
    return adminJson({ ok: false, error: "Image upload failed. Please try again." }, 500);
  }
}
