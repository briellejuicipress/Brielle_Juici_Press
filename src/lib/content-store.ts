/**
 * Server-only content persistence backed by Vercel Blob.
 *
 * - One private JSON blob holds the entire published site content, so edits
 *   appear immediately on all five pages without a redeploy.
 * - Public image blobs are uploaded with random suffixes so browser/CDN caches
 *   never serve a stale image after replacement.
 * - Every save writes a private snapshot first, giving the admin simple rollback.
 */
import { del, get, list, put, BlobNotFoundError } from "@vercel/blob";
import { cookies } from "next/headers";
import { DEFAULT_CONTENT } from "@/data/default-content";
import {
  ALLOWED_IMAGE_TYPES,
  CONTENT_BLOB_PATH,
  DRAFT_CONTENT_BLOB_PATH,
  CONTENT_HISTORY_PREFIX,
  IMAGE_SLOTS,
  MAX_HISTORY_SNAPSHOTS,
  MAX_IMAGE_BYTES,
  isContentStoreConfigured,
  isImageStoreConfigured,
  siteContentSchema,
  type ImageSlot,
  type SiteContent,
} from "./content-schema";
import { ADMIN_COOKIE_NAME, readAdminSession } from "./admin-auth";

export class ContentStoreUnavailableError extends Error {
  constructor() {
    super(
      "CONTENT_BLOB_READ_WRITE_TOKEN is not configured. Add a private Vercel Blob store to enable saving."
    );
    this.name = "ContentStoreUnavailableError";
  }
}

export class ImageStoreUnavailableError extends Error {
  constructor() {
    super(
      "BLOB_READ_WRITE_TOKEN is not configured. Add a public Vercel Blob store to enable image uploads."
    );
    this.name = "ImageStoreUnavailableError";
  }
}

export class ImageUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageUploadError";
  }
}

export interface ContentHistoryEntry {
  pathname: string;
  uploadedAt: string;
  size: number;
}

export interface ContentSnapshotResult {
  content: SiteContent;
  history: ContentHistoryEntry[];
}

function contentToken(): string {
  const token = process.env.CONTENT_BLOB_READ_WRITE_TOKEN;
  if (!token) throw new ContentStoreUnavailableError();
  return token;
}

function assertStore(): void {
  if (!isContentStoreConfigured()) throw new ContentStoreUnavailableError();
}

function assertImageStore(): void {
  if (!isImageStoreConfigured()) throw new ImageStoreUnavailableError();
}

function blobUrlMatchesHost(url: string): boolean {
  return /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(url);
}

async function readJsonBlob(pathname: string): Promise<SiteContent | null> {
  try {
    const result = await get(pathname, {
      access: "private",
      useCache: false,
      token: contentToken(),
    });
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    const parsed = siteContentSchema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      console.error("Stored site content failed validation:", parsed.error.issues[0]);
      return null;
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    console.error("Unable to read blob:", pathname, error);
    return null;
  }
}

export async function getPublishedSiteContent(): Promise<SiteContent> {
  if (!isContentStoreConfigured()) return DEFAULT_CONTENT;
  return (await readJsonBlob(CONTENT_BLOB_PATH)) ?? DEFAULT_CONTENT;
}
export async function getDraftSiteContent(): Promise<SiteContent | null> {
  if (!isContentStoreConfigured()) return null;
  return await readJsonBlob(DRAFT_CONTENT_BLOB_PATH);
}
/** Reads live content; supports authenticated draft preview via bjp_preview cookie. */
export async function getSiteContent(): Promise<SiteContent> {
  if (!isContentStoreConfigured()) return DEFAULT_CONTENT;
  try {
    const jar = await cookies();
    const preview = jar.get("bjp_preview")?.value === "draft";
    const authed = !!readAdminSession(jar.get(ADMIN_COOKIE_NAME)?.value);
    if (preview && authed) {
      const draft = await getDraftSiteContent();
      if (draft) return draft;
    }
  } catch {}
  return getPublishedSiteContent();
}

async function listHistoryEntries(): Promise<ContentHistoryEntry[]> {
  if (!isContentStoreConfigured()) return [];
  try {
    const { blobs } = await list({
      prefix: CONTENT_HISTORY_PREFIX,
      limit: 1000,
      token: contentToken(),
    });
    return blobs
      .filter((blob) => blob.pathname.endsWith(".json"))
      .sort((a, b) => b.uploadedAt.getTime() - a.uploadedAt.getTime())
      .map((blob) => ({
        pathname: blob.pathname,
        uploadedAt: blob.uploadedAt.toISOString(),
        size: blob.size,
      }));
  } catch (error) {
    console.error("Unable to list content history:", error);
    return [];
  }
}

export async function getContentHistory(): Promise<ContentHistoryEntry[]> {
  return (await listHistoryEntries()).slice(0, MAX_HISTORY_SNAPSHOTS);
}

async function writeContent(nextContent: SiteContent): Promise<ContentSnapshotResult> {
  assertStore();
  const token = contentToken();
  // Snapshot the actual published version so rollback always restores the live site,
  // even when the owner currently has draft preview enabled.
  const currentContent = await getPublishedSiteContent();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const snapshotPath = `${CONTENT_HISTORY_PREFIX}${timestamp}.json`;

  // Best-effort snapshot of the previous published version before overwriting.
  try {
    await put(snapshotPath, JSON.stringify(currentContent), {
      access: "private",
      addRandomSuffix: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
      token,
    });
  } catch (error) {
    console.error("Unable to create content snapshot:", error);
  }

  const saved: SiteContent = {
    ...nextContent,
    updatedAt: new Date().toISOString(),
  };

  await put(CONTENT_BLOB_PATH, JSON.stringify(saved), {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
    cacheControlMaxAge: 60,
    token,
  });

  const history = await listHistoryEntries();
  const stale = history.slice(MAX_HISTORY_SNAPSHOTS);
  if (stale.length > 0) {
    await Promise.allSettled(stale.map((entry) => del(entry.pathname, { token })));
  }

  return {
    content: saved,
    history: history.slice(0, MAX_HISTORY_SNAPSHOTS),
  };
}

async function putContentBlob(path: string, content: SiteContent): Promise<void> {
  await put(path, JSON.stringify(content, null, 2), {
    access: "private", addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 0, contentType: "application/json", token: contentToken(),
  });
}
export async function saveDraftSiteContent(input: unknown): Promise<ContentSnapshotResult> {
  const next = siteContentSchema.parse({ ...(input as object), version: 1, status: "draft", updatedAt: new Date().toISOString() });
  await putContentBlob(DRAFT_CONTENT_BLOB_PATH, next);
  return { content: next, history: await getContentHistory() };
}
export async function publishSiteContent(input: unknown): Promise<ContentSnapshotResult> {
  const next = siteContentSchema.parse({ ...(input as object), version: 1, status: "published", updatedAt: new Date().toISOString() });
  const result = await writeContent(next);
  await putContentBlob(DRAFT_CONTENT_BLOB_PATH, result.content);
  return result;
}
export async function saveSiteContent(input: unknown): Promise<ContentSnapshotResult> { return publishSiteContent(input); }

export async function resetSiteContent(): Promise<ContentSnapshotResult> {
  const result = await writeContent(DEFAULT_CONTENT);
  await putContentBlob(DRAFT_CONTENT_BLOB_PATH, result.content);
  return result;
}

export async function restoreContentSnapshot(
  pathname: string
): Promise<ContentSnapshotResult> {
  assertStore();
  if (
    typeof pathname !== "string" ||
    !pathname.startsWith(CONTENT_HISTORY_PREFIX) ||
    !pathname.endsWith(".json")
  ) {
    throw new Error("Invalid snapshot path.");
  }
  const snapshot = await readJsonBlob(pathname);
  if (!snapshot) throw new Error("That saved version could not be found.");
  const result = await writeContent(snapshot);
  await putContentBlob(DRAFT_CONTENT_BLOB_PATH, result.content);
  return result;
}

function detectImageType(bytes: Buffer): (typeof ALLOWED_IMAGE_TYPES)[number] | null {
  if (bytes.length < 12) return null;
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  if (
    bytes.toString("ascii", 4, 8) === "ftyp" &&
    /^(avif|avis|mif1)/i.test(bytes.toString("ascii", 8, 12))
  ) {
    return "image/avif";
  }
  return null;
}

const EXTENSIONS: Record<(typeof ALLOWED_IMAGE_TYPES)[number], string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/avif": "avif",
};

export async function uploadSiteImage(
  slot: string,
  fileBytes: Uint8Array,
  declaredType: string
): Promise<{ slot: ImageSlot; url: string }> {
  assertStore();
  assertImageStore();
  if (!IMAGE_SLOTS.includes(slot as ImageSlot)) {
    throw new ImageUploadError("Unknown image slot.");
  }
  if (fileBytes.byteLength === 0 || fileBytes.byteLength > MAX_IMAGE_BYTES) {
    throw new ImageUploadError("Image must be between 1 byte and 5 MB.");
  }
  const bytes = Buffer.from(fileBytes);
  const detectedType = detectImageType(bytes);
  if (!detectedType) {
    throw new ImageUploadError("Only valid PNG, JPG, WEBP, or AVIF images are supported.");
  }
  if (declaredType && declaredType !== detectedType) {
    throw new ImageUploadError("The file type does not match the image contents.");
  }

  const typedSlot = slot as ImageSlot;
  const pathname = `images/${typedSlot}-${Date.now()}.${EXTENSIONS[detectedType]}`;
  const uploaded = await put(pathname, bytes, {
    access: "public",
    contentType: detectedType,
    addRandomSuffix: true,
    cacheControlMaxAge: 31536000,
  });

  // Clean up the previous uploaded blob so replacements do not accumulate.
  const current = await getSiteContent();
  const previousUrl = current.images[typedSlot];
  if (blobUrlMatchesHost(previousUrl)) {
    try {
      await del(previousUrl);
    } catch (error) {
      console.error("Unable to delete replaced image:", previousUrl, error);
    }
  }

  return { slot: typedSlot, url: uploaded.url };
}
