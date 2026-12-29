'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Unplug,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AdminConfirmDialog } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import type {
  ExperienceAdIntegrationStatusDto,
  ExternalAdPlatform,
} from '@/lib/experience/types';

interface ExternalAdIntegrationsPanelProps {
  integrations: ExperienceAdIntegrationStatusDto[];
  onRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
}

export function ExternalAdIntegrationsPanel({
  integrations,
  onRefresh,
  onError,
}: ExternalAdIntegrationsPanelProps) {
  const [drafts, setDrafts] = React.useState<
    Record<
      string,
      {
        accountId: string;
        dailySpendLimit: number;
        monthlySpendLimit: number;
        requireLaunchConfirmation: boolean;
      }
    >
  >({});
  const [busyPlatform, setBusyPlatform] = React.useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = React.useState<ExternalAdPlatform | null>(null);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingFnRef = React.useRef<(() => Promise<void>) | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const saveLimits = async (platform: ExternalAdPlatform) => {
    const base = integrations.find((item) => item.platform === platform);
    const d =
      drafts[platform] ??
      (base
        ? {
            accountId: base.accountId ?? '',
            dailySpendLimit: base.dailySpendLimit,
            monthlySpendLimit: base.monthlySpendLimit,
            requireLaunchConfirmation: base.requireLaunchConfirmation,
          }
        : undefined);
    if (!d) return;
    setBusyPlatform(platform);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/integrations/${platform}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          accountId: d.accountId.trim() || null,
          dailySpendLimit: d.dailySpendLimit,
          monthlySpendLimit: d.monthlySpendLimit,
          requireLaunchConfirmation: d.requireLaunchConfirmation,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingFnRef.current = async () => {
          await saveLimits(platform);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        onError(body.error ?? 'Failed to update integration limits.');
        return;
      }
      setNotice(`Saved spending caps and account settings for ${platform}.`);
      await onRefresh();
      setDrafts((prev) => {
        const copy = { ...prev };
        delete copy[platform];
        return copy;
      });
    } finally {
      setBusyPlatform(null);
    }
  };

  const executeRevoke = async (platform: ExternalAdPlatform) => {
    setBusyPlatform(platform);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/integrations/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke' }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingFnRef.current = async () => {
          await executeRevoke(platform);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        onError(body.error ?? 'Failed to revoke ad platform token.');
        return;
      }
      setNotice(`Revoked and cleared encrypted OAuth tokens for ${platform}.`);
      await onRefresh();
    } finally {
      setBusyPlatform(null);
    }
  };

  const syncMetrics = async (platform: ExternalAdPlatform) => {
    setBusyPlatform(platform);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/integrations/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync' }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        onError(body.error ?? 'External sync blocked without OAuth connection.');
        return;
      }
      setNotice(body.message ?? `Sync verified for ${platform}.`);
      await onRefresh();
    } finally {
      setBusyPlatform(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <div className="space-y-1">
          <p className="font-bold text-white">
            Website Publicity vs. Paid External Advertising Separation
          </p>
          <p className="text-amber-100/90">
            Publishing campaigns on BRIELLE&apos;s homepage or website catalog costs GH₵ 0 and never launches paid external ads. Paid campaigns on Meta Ads, Google Ads, or TikTok Ads require configured server OAuth credentials, encrypted server-side token exchange, owner spend ceilings, and explicit launch confirmation.
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-2.5 text-xs text-[#d9f99d]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {integrations.map((item) => {
          const d = drafts[item.platform] ?? {
            accountId: item.accountId ?? '',
            dailySpendLimit: item.dailySpendLimit,
            monthlySpendLimit: item.monthlySpendLimit,
            requireLaunchConfirmation: item.requireLaunchConfirmation,
          };
          const isConnected = item.connectionStatus === 'connected';
          return (
            <div
              key={item.platform}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.displayName}</h3>
                    <p className="mt-0.5 text-[11px] text-neutral-400">
                      Scopes: {item.oauthScopes.join(', ')}
                    </p>
                  </div>
                  {isConnected ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#84cc16]/45 bg-[#84cc16]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#d9f99d]">
                      <CheckCircle2 className="h-3 w-3" />
                      Connected
                    </span>
                  ) : item.envConfigured ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[10px] font-bold text-sky-200">
                      <KeyRound className="h-3 w-3" />
                      OAuth Ready
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-200">
                      <AlertTriangle className="h-3 w-3" />
                      Not Configured
                    </span>
                  )}
                </div>

                {!item.envConfigured && (
                  <div className="rounded-xl border border-white/10 bg-[#050508] p-2.5 text-[11px] text-neutral-400">
                    <p className="font-semibold text-neutral-200">Owner Credentials Required:</p>
                    <p className="mt-0.5 font-mono text-[10px] text-amber-200">
                      {item.missingEnvVars.join(', ')}
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">
                      Ad Account / Advertiser ID
                    </Label>
                    <Input
                      value={d.accountId}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [item.platform]: { ...d, accountId: e.target.value },
                        }))
                      }
                      placeholder="e.g. act_123456789"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[11px] text-neutral-300">Daily Limit (GH₵)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={d.dailySpendLimit}
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [item.platform]: {
                              ...d,
                              dailySpendLimit: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[11px] text-neutral-300">Monthly Cap (GH₵)</Label>
                      <Input
                        type="number"
                        min={0}
                        value={d.monthlySpendLimit}
                        onChange={(e) =>
                          setDrafts((p) => ({
                            ...p,
                            [item.platform]: {
                              ...d,
                              monthlySpendLimit: Math.max(0, Number(e.target.value) || 0),
                            },
                          }))
                        }
                        className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-neutral-300">
                    <input
                      type="checkbox"
                      checked={d.requireLaunchConfirmation}
                      onChange={(e) =>
                        setDrafts((p) => ({
                          ...p,
                          [item.platform]: {
                            ...d,
                            requireLaunchConfirmation: e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                    />
                    Require owner confirmation before launch
                  </label>
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex flex-wrap gap-2">
                  {item.envConfigured && !isConnected ? (
                    <a
                      href={`/api/admin/experience/integrations/${item.platform}/oauth/start`}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#84cc16] px-3 text-xs font-bold text-[#041106] hover:bg-[#a3e635]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Connect OAuth
                    </a>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyPlatform === item.platform}
                      onClick={() => void syncMetrics(item.platform)}
                      className="h-8 flex-1 border-white/15 bg-white/5 text-xs text-white"
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Sync Metrics
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyPlatform === item.platform}
                    onClick={() => void saveLimits(item.platform)}
                    className="h-8 border-white/15 bg-white/5 text-xs text-white"
                  >
                    Save Caps
                  </Button>
                </div>

                {(isConnected || item.hasStoredToken) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={busyPlatform === item.platform}
                    onClick={() => setRevokeTarget(item.platform)}
                    className="h-8 w-full text-xs text-red-300 hover:bg-red-500/10"
                  >
                    <Unplug className="mr-1.5 h-3.5 w-3.5" />
                    Revoke OAuth Token &amp; Disconnect
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AdminConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
        title={`Revoke ${revokeTarget ?? ''} OAuth Tokens?`}
        description="Encrypted server-side access and refresh tokens will be deleted immediately and external campaign syncing will stop."
        confirmLabel="Revoke Token"
        busy={Boolean(busyPlatform)}
        onConfirm={async () => {
          if (!revokeTarget) return;
          const target = revokeTarget;
          setRevokeTarget(null);
          await executeRevoke(target);
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="modify external ad spending limits or revoke OAuth credentials"
        onVerified={async () => {
          const fn = pendingFnRef.current;
          pendingFnRef.current = null;
          if (fn) await fn();
        }}
      />
    </div>
  );
}
