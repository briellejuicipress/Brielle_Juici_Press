'use client';

import * as React from 'react';
import { Globe, Loader2, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import type {
  ExperienceCampaignRecord,
  ExperienceHomepagePublicitySettings,
} from '@/lib/experience/types';

interface HomepagePublicityPanelProps {
  settings: ExperienceHomepagePublicitySettings;
  campaigns: ExperienceCampaignRecord[];
  onUpdated: () => Promise<void>;
  onError: (msg: string | null) => void;
}

export function HomepagePublicityPanel({
  settings,
  campaigns,
  onUpdated,
  onError,
}: HomepagePublicityPanelProps) {
  const [draftOverride, setDraftOverride] =
    React.useState<ExperienceHomepagePublicitySettings | null>(null);
  const draft = draftOverride ?? settings;
  const [saving, setSaving] = React.useState(false);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingSaveRef = React.useRef<(() => Promise<void>) | null>(null);

  const homepageEligibleCampaigns = campaigns.filter(
    (c) => c.status !== 'archived' && c.kind !== 'social_post'
  );

  const persistPatch = async (
    patch: Partial<ExperienceHomepagePublicitySettings> & { changeSummary?: string }
  ) => {
    setSaving(true);
    onError(null);
    try {
      const res = await fetch('/api/admin/experience/ads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingSaveRef.current = async () => {
          await persistPatch(patch);
        };
        setReauthOpen(true);
        return;
      }
      if (!res.ok) {
        onError(body.error ?? 'Failed to save homepage publicity settings.');
        return;
      }
      await onUpdated();
      setDraftOverride(null);
    } finally {
      setSaving(false);
    }
  };

  const toggleMasterPublicity = async () => {
    const nextEnabled = !draft.homepagePublicityEnabled;
    setDraftOverride((prev) => ({ ...(prev ?? settings), homepagePublicityEnabled: nextEnabled }));
    await persistPatch({
      homepagePublicityEnabled: nextEnabled,
      changeSummary: nextEnabled
        ? 'Turned Homepage Publicity ON'
        : 'Turned Homepage Publicity OFF',
    });
  };

  const toggleCampaignInclusion = (campaignId: string) => {
    const exists = draft.activeCampaignIds.includes(campaignId);
    const nextIds = exists
      ? draft.activeCampaignIds.filter((id) => id !== campaignId)
      : [...draft.activeCampaignIds, campaignId];
    setDraftOverride((prev) => ({ ...(prev ?? settings), activeCampaignIds: nextIds }));
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#a3e635]" />
            <h2 className="text-sm font-bold text-white">
              Website Homepage Publicity Control
            </h2>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                draft.homepagePublicityEnabled
                  ? 'border-[#84cc16]/50 bg-[#84cc16]/15 text-[#d9f99d]'
                  : 'border-neutral-700 bg-neutral-900 text-neutral-400'
              }`}
            >
              Homepage Publicity: {draft.homepagePublicityEnabled ? 'ON' : 'OFF'}
            </span>
          </div>
          <p className="max-w-2xl text-xs text-neutral-400">
            {draft.homepagePublicityEnabled
              ? 'Approved active promotional banners, campaign hero highlights, featured products, and campaign CTAs display live on `/` inside their scheduled start/end dates.'
              : 'Promotional publicity slots are hidden across `/` and the clean flagship homepage is restored without affecting navigation, store catalog, or checkout.'}
          </p>
        </div>

        <Button
          type="button"
          variant={draft.homepagePublicityEnabled ? 'lime' : 'outline'}
          size="sm"
          disabled={saving}
          onClick={() => void toggleMasterPublicity()}
          className="min-h-[42px] px-4 text-xs font-extrabold uppercase tracking-wider"
        >
          {saving ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : draft.homepagePublicityEnabled ? (
            <ToggleRight className="mr-1.5 h-4 w-4" />
          ) : (
            <ToggleLeft className="mr-1.5 h-4 w-4" />
          )}
          Homepage Publicity: {draft.homepagePublicityEnabled ? 'ON' : 'OFF'}
        </Button>
      </div>

      {/* Placement Switches & Spend Ceilings */}
      <div className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-7">
          <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
            Homepage Publicity Surface Switches
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[
              {
                key: 'showPromoBanners' as const,
                label: 'Show Promotional Banners & Ribbons',
              },
              {
                key: 'showCampaignHero' as const,
                label: 'Show Campaign Hero Overrides',
              },
              {
                key: 'showCampaignFeaturedProducts' as const,
                label: 'Show Campaign Featured Products',
              },
              {
                key: 'showCampaignCtas' as const,
                label: 'Show Campaign CTA Action Buttons',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#060807] px-3 py-2 text-xs text-neutral-200"
              >
                <input
                  type="checkbox"
                  checked={draft[item.key]}
                  onChange={(e) =>
                    setDraftOverride((p) => ({ ...(p ?? settings), [item.key]: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          {homepageEligibleCampaigns.length > 0 && (
            <div className="pt-2">
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Optional Specific Campaign Filter (leave unchecked to display all active scheduled campaigns)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {homepageEligibleCampaigns.map((camp) => {
                  const selected = draft.activeCampaignIds.includes(camp.id);
                  return (
                    <button
                      key={camp.id}
                      type="button"
                      onClick={() => toggleCampaignInclusion(camp.id)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                        selected
                          ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                          : 'border-white/10 bg-[#050508] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {camp.title} ({camp.status})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-amber-400/20 bg-amber-500/5 p-3.5 lg:col-span-5">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Owner Spend &amp; Budget Safeguards
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <Label className="text-[11px] text-neutral-300">Daily Spend Cap (GH₵)</Label>
              <Input
                type="number"
                min={0}
                value={draft.dailySpendLimitGhs}
                onChange={(e) =>
                  setDraftOverride((p) => ({
                    ...(p ?? settings),
                    dailySpendLimitGhs: Math.max(0, Number(e.target.value) || 0),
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
                value={draft.monthlySpendLimitGhs}
                onChange={(e) =>
                  setDraftOverride((p) => ({
                    ...(p ?? settings),
                    monthlySpendLimitGhs: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="h-8 border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-neutral-300">
            <input
              type="checkbox"
              checked={draft.requireOwnerSpendApproval}
              onChange={(e) =>
                setDraftOverride((p) => ({
                  ...(p ?? settings),
                  requireOwnerSpendApproval: e.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-white/25 bg-[#050508] accent-[#84cc16]"
            />
            Require owner confirmation before any paid external budget
          </label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saving}
            onClick={() =>
              void persistPatch({
                showPromoBanners: draft.showPromoBanners,
                showCampaignHero: draft.showCampaignHero,
                showCampaignFeaturedProducts: draft.showCampaignFeaturedProducts,
                showCampaignCtas: draft.showCampaignCtas,
                activeCampaignIds: draft.activeCampaignIds,
                dailySpendLimitGhs: draft.dailySpendLimitGhs,
                monthlySpendLimitGhs: draft.monthlySpendLimitGhs,
                requireOwnerSpendApproval: draft.requireOwnerSpendApproval,
              })
            }
            className="w-full border-white/15 bg-white/5 text-xs text-white"
          >
            Save Publicity &amp; Spend Guardrails
          </Button>
        </div>
      </div>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="update paid ad spending limits"
        onVerified={async () => {
          const fn = pendingSaveRef.current;
          pendingSaveRef.current = null;
          if (fn) await fn();
        }}
      />
    </div>
  );
}
