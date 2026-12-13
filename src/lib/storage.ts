'use client';

const storageAvailable = typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(path, init);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function apiFetchWithStatus<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: T | null }> {
  try {
    const res = await fetch(path, init);
    if (!res.ok) return { ok: false, status: res.status, data: null };
    return { ok: true, status: res.status, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export async function storageGet(key: string): Promise<{ value: string | null }> {
  const api = await apiFetch<{ value: string | null }>('/api/store?key=' + encodeURIComponent(key));
  if (api && api.value != null) return api;
  if (storageAvailable) {
    const raw = window.localStorage.getItem(key);
    return { value: raw ?? (api ? api.value : null) };
  }
  return api ?? { value: null };
}

export async function storageSet(key: string, value: string): Promise<boolean> {
  const api = await apiFetchWithStatus<{ ok: boolean }>('/api/store', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key, value }),
  });
  if (api.ok && api.data?.ok) return true;
  if (!api.ok && (api.status === 401 || api.status === 403)) return false;
  if (storageAvailable) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function storageDelete(key: string): Promise<boolean> {
  const api = await apiFetchWithStatus<{ ok: boolean }>('/api/store?key=' + encodeURIComponent(key), {
    method: 'DELETE',
  });
  if (api.ok && api.data?.ok) return true;
  if (!api.ok && (api.status === 401 || api.status === 403 || api.status >= 500)) return false;
  if (storageAvailable) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function normalizeKey(key: string): string {
  return key.replace(/[^a-z0-9._-]/gi, '_');
}

export async function storageList(prefix: string): Promise<{ keys: string[] }> {
  const api = await apiFetch<{ keys: string[] }>('/api/store?prefix=' + encodeURIComponent(prefix));
  const serverKeys = api ? api.keys : [];
  const seen = new Set(serverKeys.map(normalizeKey));
  if (storageAvailable) {
    try {
      const localKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(prefix) && !seen.has(normalizeKey(key))) {
          const raw = window.localStorage.getItem(key);
          if (raw != null) seen.add(normalizeKey(key));
          localKeys.push(key);
        }
      }
      const merged = [...serverKeys, ...localKeys].sort();
      return { keys: merged };
    } catch {
      return api ?? { keys: [] };
    }
  }
  return api ?? { keys: [] };
}

export const storageAvailableFlag = storageAvailable;
