"use client";

import { useEffect, useState } from "react";
import type { AdminState } from "@/lib/admin-state";
import { DEFAULT_ADMIN_STATE } from "@/lib/admin-state";

export function useAdminState() {
  const [state, setState] = useState<AdminState>(DEFAULT_ADMIN_STATE);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [storeConfigured, setStoreConfigured] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/state", { cache: "no-store" });
      const body = (await res.json()) as { ok?: boolean; state?: AdminState; storeConfigured?: boolean; error?: string };
      if (!res.ok || !body.ok || !body.state) throw new Error(body.error || "Unable to load admin data.");
      setState(body.state);
      setStoreConfigured(Boolean(body.storeConfigured));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load admin data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const save = async (next: AdminState, activity?: { area: string; message: string; kind?: "publish"|"content"|"media"|"operations"|"settings"|"system" }) => {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ state: next, activity }),
      });
      const body = (await res.json()) as { ok?: boolean; state?: AdminState; error?: string };
      if (!res.ok || !body.ok || !body.state) throw new Error(body.error || "Unable to save.");
      setState(body.state);
      return body.state;
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unable to save.";
      setError(msg);
      throw e;
    } finally {
      setSaving(false);
    }
  };

  return { state, setState, loading, saving, error, setError, storeConfigured, reload: load, save };
}
