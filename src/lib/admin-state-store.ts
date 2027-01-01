import { get, put } from "@vercel/blob";
import { ADMIN_STATE_BLOB_PATH, DEFAULT_ADMIN_STATE, adminStateSchema, type AdminState, type AdminActivity } from "./admin-state";
import { isContentStoreConfigured } from "./content-schema";

export class AdminStateStoreUnavailableError extends Error {
  constructor() {
    super("CONTENT_BLOB_READ_WRITE_TOKEN is not configured. Add a private Vercel Blob store to enable admin operations data.");
    this.name = "AdminStateStoreUnavailableError";
  }
}

function contentToken(): string {
  const token = process.env.CONTENT_BLOB_READ_WRITE_TOKEN;
  if (!token) throw new AdminStateStoreUnavailableError();
  return token;
}

export async function getAdminState(): Promise<AdminState> {
  if (!isContentStoreConfigured()) return DEFAULT_ADMIN_STATE;
  try {
    const result = await get(ADMIN_STATE_BLOB_PATH, { access: "private", token: contentToken() });
    if (!result) return DEFAULT_ADMIN_STATE;
    const parsed = adminStateSchema.safeParse(await new Response(result.stream).json());
    return parsed.success ? parsed.data : DEFAULT_ADMIN_STATE;
  } catch (error) {
    const blobError = error as { status?: number; name?: string; message?: string };
    if (blobError?.name === "BlobNotFoundError" || blobError?.status === 404 || blobError?.message?.includes("not found")) {
      return DEFAULT_ADMIN_STATE;
    }
    console.error("Admin state load failed, using defaults:", error);
    return DEFAULT_ADMIN_STATE;
  }
}

export async function saveAdminState(input: unknown): Promise<AdminState> {
  const next = adminStateSchema.parse({ ...(input as object), version: 1, updatedAt: new Date().toISOString() });
  await put(ADMIN_STATE_BLOB_PATH, JSON.stringify(next, null, 2), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
    contentType: "application/json",
    token: contentToken(),
  });
  return next;
}

export function appendActivity(state: AdminState, entry: Omit<AdminActivity, "id" | "at">): AdminState {
  const activity: AdminActivity = {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    ...entry,
  };
  return { ...state, activity: [activity, ...state.activity].slice(0, 40) };
}
