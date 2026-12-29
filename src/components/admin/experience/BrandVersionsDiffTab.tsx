'use client';

import * as React from 'react';
import {
  ArrowRightLeft,
  GitCompareArrows,
  History,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdminConfirmDialog } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { diffBrandSnapshots } from '@/lib/experience/brand-system';
import type {
  ExperienceAuditRecord,
  ExperienceBrandSettingsRecord,
  ExperienceVersionRecord,
} from '@/lib/experience/types';

interface BrandVersionsDiffTabProps {
  liveBrand: ExperienceBrandSettingsRecord;
  currentDraftSnapshot: Record<string, unknown>;
  versions: ExperienceVersionRecord[];
  auditLogs: ExperienceAuditRecord[];
  onRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

function getVersionSnapshot(ver: ExperienceVersionRecord): Record<string, unknown> {
  const raw = ver.snapshot ?? {};
  if (raw.draftPayload && typeof raw.draftPayload === 'object') {
    return {
      ...raw,
      ...(raw.draftPayload as Record<string, unknown>),
    };
  }
  return raw;
}

function isHexValue(val: string): boolean {
  return /^#[0-9a-f]{3,6}$/i.test(val.trim());
}

export function BrandVersionsDiffTab({
  liveBrand,
  currentDraftSnapshot,
  versions,
  auditLogs,
  onRefresh,
  onError,
  onNotice,
}: BrandVersionsDiffTabProps) {
  const sortedVersions = [...versions].sort((a, b) => b.versionNumber - a.versionNumber);

  const [leftKey, setLeftKey] = React.useState<string>('live');
  const [rightKey, setRightKey] = React.useState<string>('draft');
  const [groupFilter, setGroupFilter] = React.useState<string>('all');

  const [rollbackTarget, setRollbackTarget] = React.useState<ExperienceVersionRecord | null>(
    null
  );
  const [rollingBack, setRollingBack] = React.useState(false);
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [pendingRollbackVersion, setPendingRollbackVersion] = React.useState<number | null>(
    null
  );

  const resolveSnapshotByKey = (key: string): Record<string, unknown> => {
    if (key === 'live') {
      return {
        brandName: liveBrand.brandName,
        wordmarkPrefix: liveBrand.wordmarkPrefix,
        wordmarkSub: liveBrand.wordmarkSub,
        tagline: liveBrand.tagline,
        description: liveBrand.description,
        defaultSeoTitle: liveBrand.defaultSeoTitle,
        defaultSeoDescription: liveBrand.defaultSeoDescription,
        logoSystem: liveBrand.logoSystem,
        iconographyManifest: liveBrand.iconographyManifest,
        colorTokens: liveBrand.colorTokens,
        typographyTokens: liveBrand.typographyTokens,
        componentGuidelines: liveBrand.componentGuidelines,
      };
    }
    if (key === 'draft') {
      return currentDraftSnapshot;
    }
    const ver = sortedVersions.find((v) => String(v.versionNumber) === key);
    return ver ? getVersionSnapshot(ver) : {};
  };

  const leftSnapshot = resolveSnapshotByKey(leftKey);
  const rightSnapshot = resolveSnapshotByKey(rightKey);
  const allDiffs = diffBrandSnapshots(leftSnapshot, rightSnapshot);
  const groups = Array.from(new Set(allDiffs.map((d) => d.group)));
  const visibleDiffs =
    groupFilter === 'all' ? allDiffs : allDiffs.filter((d) => d.group === groupFilter);

  const executeRollback = async (targetVersionNumber: number): Promise<void> => {
    onError(null);
    onNotice(null);
    setRollingBack(true);
    try {
      const res = await fetch('/api/admin/experience/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: 'brand',
          entityId: 'global-brand',
          action: 'rollback',
          targetVersionNumber,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
      };

      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        setPendingRollbackVersion(targetVersionNumber);
        setReauthOpen(true);
        return;
      }

      if (!res.ok) {
        onError(body.error ?? `Failed to restore version v${targetVersionNumber}`);
        return;
      }

      setRollbackTarget(null);
      onNotice(`Brand version v${targetVersionNumber} restored.`);
      await onRefresh();
    } finally {
      setRollingBack(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Side-by-Side Brand Version Comparator */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <GitCompareArrows className="h-4 w-4 text-[#a3e635]" />
              Compare Brand Versions
            </h2>
            <p className="mt-0.5 text-xs text-neutral-400">
              Inspect exact token, logo, icon, typography, and component differences between live published branding, your working draft, or any historical snapshot.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              const prevLeft = leftKey;
              setLeftKey(rightKey);
              setRightKey(prevLeft);
            }}
            className="min-h-[38px] border-white/15 bg-white/[0.04] text-xs text-neutral-200"
          >
            <ArrowRightLeft className="mr-1.5 h-3.5 w-3.5" />
            Swap Sides
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Baseline (Before)
            </label>
            <select
              value={leftKey}
              onChange={(e) => {
                setLeftKey(e.target.value);
                setGroupFilter('all');
              }}
              aria-label="Compare baseline brand version"
              className="flex h-10 w-full rounded-lg border border-white/15 bg-[#050508] px-3 text-xs text-white"
            >
              <option value="live">
                Published Live (v{liveBrand.currentVersion})
              </option>
              <option value="draft">Current Editor Draft</option>
              {sortedVersions.map((ver) => (
                <option key={`l-${ver.id}`} value={String(ver.versionNumber)}>
                  v{ver.versionNumber} ({ver.workflowStatus}) —{' '}
                  {ver.changeSummary || 'Snapshot'}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Comparison Target (After)
            </label>
            <select
              value={rightKey}
              onChange={(e) => {
                setRightKey(e.target.value);
                setGroupFilter('all');
              }}
              aria-label="Compare target brand version"
              className="flex h-10 w-full rounded-lg border border-white/15 bg-[#050508] px-3 text-xs text-white"
            >
              <option value="draft">Current Editor Draft</option>
              <option value="live">
                Published Live (v{liveBrand.currentVersion})
              </option>
              {sortedVersions.map((ver) => (
                <option key={`r-${ver.id}`} value={String(ver.versionNumber)}>
                  v{ver.versionNumber} ({ver.workflowStatus}) —{' '}
                  {ver.changeSummary || 'Snapshot'}
                </option>
              ))}
            </select>
          </div>
        </div>

        {groups.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setGroupFilter('all')}
              className={`min-h-[32px] rounded-full border px-3 text-[11px] font-semibold transition ${
                groupFilter === 'all'
                  ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                  : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white'
              }`}
            >
              All Changes ({allDiffs.length})
            </button>
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`min-h-[32px] rounded-full border px-3 text-[11px] font-semibold transition ${
                  groupFilter === grp
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                    : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:text-white'
                }`}
              >
                {grp} ({allDiffs.filter((d) => d.group === grp).length})
              </button>
            ))}
          </div>
        )}

        {visibleDiffs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-white/15 bg-[#050508] px-4 py-8 text-center text-xs text-neutral-400">
            Zero differences detected between the two selected snapshots.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#050508]">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-neutral-400">
                  <th className="px-3 py-2.5">Domain</th>
                  <th className="px-3 py-2.5">Token / Property</th>
                  <th className="px-3 py-2.5">Before</th>
                  <th className="px-3 py-2.5">After</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {visibleDiffs.map((item) => (
                  <tr key={`${item.group}-${item.key}`} className="align-top">
                    <td className="px-3 py-2.5 font-semibold text-neutral-300">
                      {item.group}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-[#a3e635]">
                      {item.key}
                    </td>
                    <td className="px-3 py-2.5 text-neutral-400 break-all">
                      <span className="inline-flex items-center gap-1.5">
                        {isHexValue(item.before) && (
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/25"
                            style={{ backgroundColor: item.before }}
                          />
                        )}
                        {item.before}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-white break-all">
                      <span className="inline-flex items-center gap-1.5">
                        {isHexValue(item.after) && (
                          <span
                            className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/25"
                            style={{ backgroundColor: item.after }}
                          />
                        )}
                        {item.after}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recorded Brand Snapshots & One-Click Rollback */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <History className="h-4 w-4 text-[#a3e635]" />
            Recorded Brand Versions ({sortedVersions.length})
          </h3>
        </div>

        {sortedVersions.length === 0 ? (
          <p className="text-xs text-neutral-500">
            Save a brand draft or publish a change to create immutable version snapshots.
          </p>
        ) : (
          <div className="space-y-2">
            {sortedVersions.map((ver) => (
              <div
                key={ver.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#050508] p-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-white">
                      v{ver.versionNumber}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase text-neutral-300">
                      {ver.workflowStatus}
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      {new Date(ver.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="truncate text-xs text-neutral-300">
                    {ver.changeSummary || 'Global brand snapshot'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLeftKey(String(ver.versionNumber));
                      setRightKey('draft');
                    }}
                    className="min-h-[34px] border-white/15 bg-white/[0.03] text-[11px] text-neutral-200"
                  >
                    Compare vs Draft
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={rollingBack}
                    onClick={() => setRollbackTarget(ver)}
                    className="min-h-[34px] border-[#84cc16]/30 bg-[#84cc16]/10 text-[11px] text-[#d9f99d]"
                  >
                    <RotateCcw className="mr-1.5 h-3 w-3" />
                    Restore v{ver.versionNumber}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Audit History */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-5 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <ShieldCheck className="h-4 w-4 text-[#a3e635]" />
          Brand, Template &amp; Asset Governance Audit Log ({auditLogs.length})
        </h3>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-neutral-500">No audit entries recorded yet.</p>
        ) : (
          <div className="max-h-[320px] space-y-2 overflow-y-auto pr-1">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#050508] px-3 py-2.5 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#a3e635]">
                      {log.entityType}
                    </span>
                    <span className="font-semibold text-white">{log.action}</span>
                    {log.fromStatus && log.toStatus && (
                      <span className="text-[11px] text-neutral-400">
                        ({log.fromStatus} → {log.toStatus})
                      </span>
                    )}
                  </div>
                  <p className="truncate font-mono text-[10px] text-neutral-500">
                    Entity: {log.entityId}
                  </p>
                </div>
                <span className="text-[11px] text-neutral-500">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <AdminConfirmDialog
        open={Boolean(rollbackTarget)}
        onOpenChange={(open) => {
          if (!open) setRollbackTarget(null);
        }}
        title={
          rollbackTarget
            ? `Restore Brand Snapshot v${rollbackTarget.versionNumber}`
            : 'Restore Brand Snapshot'
        }
        description={
          rollbackTarget?.workflowStatus === 'published'
            ? `Restoring published version v${rollbackTarget.versionNumber} updates live storefront design tokens, logos, and icons immediately after owner verification.`
            : `Restoring v${rollbackTarget?.versionNumber ?? ''} loads that snapshot into your draft queue without changing the live storefront until published.`
        }
        confirmLabel={
          rollbackTarget ? `Restore v${rollbackTarget.versionNumber}` : 'Restore'
        }
        busy={rollingBack}
        onConfirm={async () => {
          if (!rollbackTarget) return;
          await executeRollback(rollbackTarget.versionNumber);
        }}
      />

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={
          pendingRollbackVersion
            ? `roll back global brand to version v${pendingRollbackVersion}`
            : 'roll back global brand'
        }
        onVerified={async () => {
          const v = pendingRollbackVersion;
          setPendingRollbackVersion(null);
          if (v !== null) {
            await executeRollback(v);
          }
        }}
      />
    </div>
  );
}
