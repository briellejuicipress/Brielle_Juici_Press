'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import {
  AdminConfirmDialog,
} from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type {
  ExperienceSocialAccountDto,
  SocialPlatform,
} from '@/lib/experience/types';

interface SocialAccountsSecurityPanelProps {
  accounts: ExperienceSocialAccountDto[];
  onRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
}

const STATUS_BADGE: Record<
  ExperienceSocialAccountDto['connectionStatus'],
  { label: string; classes: string }
> = {
  connected: {
    label: 'Connected',
    classes: 'border-[#84cc16]/45 bg-[#84cc16]/15 text-[#d9f99d]',
  },
  expiring_soon: {
    label: 'Token Expiring Soon',
    classes: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  },
  expired: {
    label: 'Token Expired — Reauthorize',
    classes: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
  },
  oauth_configured: {
    label: 'OAuth Ready',
    classes: 'border-sky-400/40 bg-sky-500/10 text-sky-200',
  },
  revoked: {
    label: 'Disconnected',
    classes: 'border-white/15 bg-white/5 text-neutral-400',
  },
  error: {
    label: 'API Error',
    classes: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
  },
  disconnected: {
    label: 'Not Configured',
    classes: 'border-amber-400/35 bg-amber-500/10 text-amber-200',
  },
};

export function SocialAccountsSecurityPanel({
  accounts,
  onRefresh,
  onError,
}: SocialAccountsSecurityPanelProps) {
  const [draftOverrides, setDraftOverrides] = React.useState<
    Record<
      string,
      {
        externalAccountId: string;
        handle: string;
        accountName: string;
        defaultBoardId: string;
      }
    >
  >({});
  const [busyPlatform, setBusyPlatform] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<SocialPlatform | null>(null);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingActionRef = React.useRef<(() => Promise<void>) | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const getDraft = (item: ExperienceSocialAccountDto) =>
    draftOverrides[item.platform] ?? {
      externalAccountId: item.externalAccountId ?? '',
      handle: item.handle ?? '',
      accountName: item.accountName ?? '',
      defaultBoardId: item.defaultBoardId ?? '',
    };

  const updateDraft = (
    item: ExperienceSocialAccountDto,
    patch: Partial<{
      externalAccountId: string;
      handle: string;
      accountName: string;
      defaultBoardId: string;
    }>
  ) => {
    const base = getDraft(item);
    setDraftOverrides((prev) => ({
      ...prev,
      [item.platform]: { ...base, ...patch },
    }));
  };

  const saveConfig = async (item: ExperienceSocialAccountDto) => {
    const d = getDraft(item);
    setBusyPlatform(item.platform);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/social/accounts/${item.platform}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          externalAccountId: d.externalAccountId.trim() || null,
          handle: d.handle.trim() || null,
          accountName: d.accountName.trim() || null,
          defaultBoardId: d.defaultBoardId.trim() || null,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingActionRef.current = async () => {
          await saveConfig(item);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        onError(body.error ?? `Failed to update ${item.displayName} settings.`);
        return;
      }
      setNotice(`Saved platform account configuration for ${item.displayName}.`);
      setDraftOverrides((prev) => {
        const next = { ...prev };
        delete next[item.platform];
        return next;
      });
      await onRefresh();
    } finally {
      setBusyPlatform(null);
    }
  };

  const runAccountAction = async (
    platform: SocialPlatform,
    action: 'disconnect' | 'sync' | 'refresh_token'
  ) => {
    setBusyPlatform(platform);
    onError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/experience/social/accounts/${platform}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        message?: string;
      };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingActionRef.current = async () => {
          await runAccountAction(platform, action);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        onError(body.error ?? `Unable to run ${action} on ${platform}.`);
        return;
      }
      setNotice(body.message ?? `Completed ${action.replace(/_/g, ' ')} for ${platform}.`);
      await onRefresh();
    } finally {
      setBusyPlatform(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3 rounded-2xl border border-[#84cc16]/30 bg-[#0b150e] p-4 text-xs text-neutral-200">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#a3e635]" />
        <div className="space-y-1">
          <p className="font-bold text-white">
            Official OAuth 2.0 Security &amp; Platform API Compliance
          </p>
          <p className="text-neutral-300">
            BRIELLE never asks for or stores social media passwords. Tokens are exchanged server-side with PKCE + signed state cookies, stored encrypted via AES-256-GCM inside restricted service tables, monitored for scope coverage and expiration, and audited on every connect, refresh, or revocation.
          </p>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#84cc16]/40 bg-[#84cc16]/10 px-4 py-2.5 text-xs text-[#d9f99d]">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {accounts.map((item) => {
          const d = getDraft(item);
          const badge = STATUS_BADGE[item.connectionStatus];
          const isConnected =
            item.connectionStatus === 'connected' ||
            item.connectionStatus === 'expiring_soon';

          return (
            <div
              key={item.platform}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">{item.displayName}</h3>
                    <p className="text-[11px] text-neutral-400">{item.capability.apiName}</p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.classes}`}
                  >
                    {isConnected ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : item.envConfigured ? (
                      <KeyRound className="h-3 w-3" />
                    ) : (
                      <AlertTriangle className="h-3 w-3" />
                    )}
                    {badge.label}
                  </span>
                </div>

                {/* Official API Restrictions & Caveats */}
                <div className="rounded-xl border border-white/10 bg-[#050508] p-3 text-[11px] space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-neutral-200">
                    <Info className="h-3.5 w-3.5 text-sky-300" />
                    API Scope &amp; Publishing Restrictions
                  </div>
                  <p className="text-neutral-400">{item.capability.restrictionsSummary}</p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {item.requiredScopes.map((scope) => {
                      const granted = item.grantedScopes.includes(scope);
                      return (
                        <span
                          key={scope}
                          className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] ${
                            granted
                              ? 'border-[#84cc16]/40 bg-[#84cc16]/10 text-[#d9f99d]'
                              : 'border-white/10 bg-white/5 text-neutral-400'
                          }`}
                        >
                          {scope}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {!item.envConfigured && (
                  <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
                    <p className="font-semibold">Owner Server Env Variables Required:</p>
                    <p className="mt-0.5 font-mono text-[10px] text-amber-200">
                      {item.missingEnvVars.join(', ')}
                    </p>
                  </div>
                )}

                {item.lastError && (
                  <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 p-2.5 text-[11px] text-rose-200">
                    Last API notice: {item.lastError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">
                      {item.platform === 'facebook'
                        ? 'Page ID'
                        : item.platform === 'youtube'
                          ? 'Channel ID'
                          : 'Platform Account / User ID'}
                    </Label>
                    <Input
                      value={d.externalAccountId}
                      onChange={(e) => updateDraft(item, { externalAccountId: e.target.value })}
                      placeholder="Populated on OAuth or enter ID"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">Handle / Display Name</Label>
                    <Input
                      value={d.handle}
                      onChange={(e) => updateDraft(item, { handle: e.target.value })}
                      placeholder="@briellejuicipress"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                </div>

                {item.platform === 'pinterest' && (
                  <div className="space-y-1">
                    <Label className="text-[11px] text-neutral-300">
                      Default Pinterest Board ID (Required for Pins)
                    </Label>
                    <Input
                      value={d.defaultBoardId}
                      onChange={(e) => updateDraft(item, { defaultBoardId: e.target.value })}
                      placeholder="Pinterest Board ID"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white"
                    />
                  </div>
                )}

                <div className="flex flex-wrap gap-3 text-[10px] text-neutral-400">
                  <span>
                    Token Expiry:{' '}
                    {item.tokenExpiresAt
                      ? new Date(item.tokenExpiresAt).toLocaleString()
                      : 'No active token'}
                  </span>
                  <span>
                    Last Sync:{' '}
                    {item.lastSyncedAt
                      ? new Date(item.lastSyncedAt).toLocaleString()
                      : 'Never synced'}
                  </span>
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex flex-wrap gap-2">
                  {item.envConfigured && (!isConnected || item.isTokenExpired) ? (
                    <a
                      href={`/api/admin/experience/social/accounts/${item.platform}/oauth/start`}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md bg-[#84cc16] px-3 text-xs font-bold text-[#041106] hover:bg-[#a3e635]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {item.isTokenExpired ? 'Reauthorize OAuth' : 'Connect OAuth'}
                    </a>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyPlatform === item.platform}
                      onClick={() => void runAccountAction(item.platform, 'sync')}
                      className="h-8 flex-1 border-white/15 bg-white/5 text-xs text-white"
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                      Sync Metrics
                    </Button>
                  )}

                  {isConnected && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyPlatform === item.platform}
                      onClick={() => void runAccountAction(item.platform, 'refresh_token')}
                      className="h-8 border-white/15 bg-white/5 text-xs text-white"
                    >
                      Refresh Token
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={busyPlatform === item.platform}
                    onClick={() => void saveConfig(item)}
                    className="h-8 border-white/15 bg-white/5 text-xs text-white"
                  >
                    Save Config
                  </Button>

                  {item.hasStoredToken && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busyPlatform === item.platform}
                      onClick={() => setDisconnectTarget(item.platform)}
                      className="h-8 border-rose-400/35 bg-rose-500/10 text-xs text-rose-200"
                    >
                      <Unplug className="mr-1 h-3.5 w-3.5" />
                      Disconnect
                    </Button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-amber-400/20 bg-amber-500/5 p-3.5 text-[11px] text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <span>
          Disconnecting an account revokes tokens upstream where supported and permanently clears server-stored ciphertext credentials.
        </span>
      </div>

      <AdminConfirmDialog
        open={Boolean(disconnectTarget)}
        onOpenChange={(open) => {
          if (!open) setDisconnectTarget(null);
        }}
        title="Disconnect & Revoke Social OAuth Account?"
        description="This deletes the encrypted access and refresh tokens immediately and pauses automated dispatching to this platform."
        confirmLabel="Revoke & Disconnect"
        busy={Boolean(busyPlatform)}
        onConfirm={async () => {
          const target = disconnectTarget;
          setDisconnectTarget(null);
          if (target) await runAccountAction(target, 'disconnect');
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="modify or disconnect social OAuth credentials"
        onVerified={async () => {
          const fn = pendingActionRef.current;
          pendingActionRef.current = null;
          if (fn) await fn();
        }}
      />
    </div>
  );
}
