'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  History,
  Loader2,
  Rocket,
  RotateCcw,
  Save,
  ShieldAlert,
  Archive,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { AdminConfirmDialog } from '@/components/analytics/AdminChartPrimitives';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import type {
  ExperienceReviewStage,
  ExperienceVersionRecord,
  ExperienceWorkflowAction,
  ExperienceWorkflowStatus,
} from '@/lib/experience/types';

export const WORKFLOW_STATUS_LABELS: Record<ExperienceWorkflowStatus, string> = {
  draft: 'Draft',
  preview: 'Submitted / Review',
  approved: 'Approved',
  scheduled: 'Scheduled',
  published: 'Active / Live',
  paused: 'Paused',
  completed: 'Completed',
  archived: 'Archived',
};

export const WORKFLOW_STATUS_CLASSES: Record<ExperienceWorkflowStatus, string> = {
  draft: 'border-white/15 bg-white/5 text-neutral-300',
  preview: 'border-sky-400/30 bg-sky-500/10 text-sky-200',
  approved: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  scheduled: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  published: 'border-[#84cc16]/45 bg-[#84cc16]/15 text-[#d9f99d]',
  paused: 'border-orange-400/35 bg-orange-500/15 text-orange-200',
  completed: 'border-purple-400/35 bg-purple-500/15 text-purple-200',
  archived: 'border-neutral-700 bg-neutral-900 text-neutral-400',
};

interface WorkflowToolbarProps {
  entityType: 'page' | 'theme' | 'campaign' | 'brand';
  entityId: string;
  entityTitle: string;
  status: ExperienceWorkflowStatus;
  reviewStage?: ExperienceReviewStage;
  version: number;
  highImpact?: boolean;
  hasUnsavedChanges?: boolean;
  saving?: boolean;
  scheduledPublishAt?: string | null;
  expiresAt?: string | null;
  approvedAt?: string | null;
  publishedAt?: string | null;
  liveUrlPath?: string | null;
  supportsSchedule?: boolean;
  onSaveDraft: (changeNote?: string) => Promise<boolean>;
  onWorkflowUpdated: () => Promise<void>;
  onError: (msg: string | null) => void;
  hasUnpublishedDraft?: boolean;
  publishedLiveStatus?: ExperienceWorkflowStatus;
}

export function WorkflowToolbar({
  entityType,
  entityId,
  entityTitle,
  status,
  reviewStage = 'none',
  version,
  highImpact = false,
  hasUnsavedChanges = false,
  saving = false,
  scheduledPublishAt,
  expiresAt,
  approvedAt,
  publishedAt,
  liveUrlPath,
  supportsSchedule = true,
  onSaveDraft,
  onWorkflowUpdated,
  onError,
  hasUnpublishedDraft = false,
  publishedLiveStatus,
}: WorkflowToolbarProps) {
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [actionNote, setActionNote] = React.useState('');
  const [confirmState, setConfirmState] = React.useState<{
    action: ExperienceWorkflowAction;
    title: string;
    description: string;
    confirmLabel: string;
    targetVersionNumber?: number;
  } | null>(null);
  const [scheduleOpen, setScheduleOpen] = React.useState(false);
  const [scheduleStart, setScheduleStart] = React.useState(
    scheduledPublishAt ? scheduledPublishAt.slice(0, 16) : ''
  );
  const [scheduleEnd, setScheduleEnd] = React.useState(
    expiresAt ? expiresAt.slice(0, 16) : ''
  );
  const [versionsOpen, setVersionsOpen] = React.useState(false);
  const [versionsLoading, setVersionsLoading] = React.useState(false);
  const [versions, setVersions] = React.useState<ExperienceVersionRecord[]>([]);

  const [reauthOpen, setReauthOpen] = React.useState(false);
  const [reauthLabel, setReauthLabel] = React.useState('publish experience changes');
  const pendingReauthFnRef = React.useRef<(() => Promise<void>) | null>(null);

  const openScheduleModal = () => {
    setScheduleStart(scheduledPublishAt ? scheduledPublishAt.slice(0, 16) : '');
    setScheduleEnd(expiresAt ? expiresAt.slice(0, 16) : '');
    setScheduleOpen(true);
  };

  const executeWorkflow = async (
    action: ExperienceWorkflowAction,
    opts?: {
      scheduledPublishAt?: string | null;
      expiresAt?: string | null;
      targetVersionNumber?: number;
    }
  ): Promise<void> => {
    onError(null);
    const trimmedNote = actionNote.trim() || undefined;
    if (hasUnsavedChanges) {
      const saved = await onSaveDraft(trimmedNote);
      if (!saved) return;
    }

    setBusyAction(action);
    try {
      const res = await fetch('/api/admin/experience/workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType,
          entityId,
          action,
          scheduledPublishAt: opts?.scheduledPublishAt,
          expiresAt: opts?.expiresAt,
          targetVersionNumber: opts?.targetVersionNumber,
          changeSummary: trimmedNote,
          approvalNotes: trimmedNote,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string; code?: string };

      if (res.status === 403 && body.code === 'REAUTH_REQUIRED') {
        pendingReauthFnRef.current = async () => {
          await executeWorkflow(action, opts);
        };
        setReauthLabel(
          action === 'rollback'
            ? `roll back ${entityTitle} to version v${opts?.targetVersionNumber ?? ''}`
            : `publish high-impact changes for ${entityTitle}`
        );
        setReauthOpen(true);
        return;
      }

      if (!res.ok) {
        onError(body.error ?? 'Workflow update failed.');
        return;
      }

      setScheduleOpen(false);
      setVersionsOpen(false);
      setActionNote('');
      await onWorkflowUpdated();
    } finally {
      setBusyAction(null);
    }
  };

  const openVersions = async () => {
    setVersionsOpen(true);
    setVersionsLoading(true);
    try {
      const res = await fetch(
        `/api/admin/experience/versions?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
        { cache: 'no-store' }
      );
      if (res.ok) {
        const body = (await res.json()) as { versions?: ExperienceVersionRecord[] };
        setVersions(Array.isArray(body.versions) ? body.versions : []);
      }
    } finally {
      setVersionsLoading(false);
    }
  };

  const isBusy = saving || busyAction !== null;

  return (
    <>
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${WORKFLOW_STATUS_CLASSES[status]}`}
            >
              {WORKFLOW_STATUS_LABELS[status]}
            </span>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-neutral-300">
              v{version}
            </span>
            {highImpact && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                <ShieldAlert className="h-3 w-3" />
                High-Impact Approval
              </span>
            )}
            {hasUnpublishedDraft && (
              <span className="rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-sky-200">
                Live stays {publishedLiveStatus ?? 'published'} until Draft is published
              </span>
            )}
            {hasUnsavedChanges && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Unsaved draft edits
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {liveUrlPath && (status === 'published' || publishedLiveStatus === 'published') && (
              <a
                href={liveUrlPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#84cc16]/35 bg-[#84cc16]/10 px-3 text-xs font-semibold text-[#d9f99d] hover:bg-[#84cc16]/20"
              >
                <Eye className="h-3.5 w-3.5" />
                View Live
              </a>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openVersions}
              disabled={isBusy}
              className="min-h-[38px] border-white/15 bg-white/[0.03] text-xs text-neutral-200"
            >
              <History className="mr-1.5 h-3.5 w-3.5" />
              Version History
            </Button>
          </div>
        </div>

        {(approvedAt || publishedAt || scheduledPublishAt || expiresAt) && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-neutral-400">
            {approvedAt && <span>Approved: {new Date(approvedAt).toLocaleString()}</span>}
            {publishedAt && <span>Published: {new Date(publishedAt).toLocaleString()}</span>}
            {scheduledPublishAt && (
              <span>Scheduled: {new Date(scheduledPublishAt).toLocaleString()}</span>
            )}
            {expiresAt && <span>Expires: {new Date(expiresAt).toLocaleString()}</span>}
          </div>
        )}

        {/* Visual 6-Stage Governance Pipeline Steps */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-medium text-neutral-500">
          {[
            { key: 'draft', label: 'Draft', active: status === 'draft' },
            {
              key: 'submitted',
              label: 'Submitted',
              active: status === 'preview' && reviewStage !== 'reviewed',
            },
            {
              key: 'reviewed',
              label: 'Reviewed',
              active: status === 'preview' && reviewStage === 'reviewed',
            },
            { key: 'approved', label: 'Approved', active: status === 'approved' },
            { key: 'scheduled', label: 'Scheduled', active: status === 'scheduled' },
            { key: 'published', label: 'Published', active: status === 'published' },
            ...(entityType === 'campaign'
              ? [
                  { key: 'paused', label: 'Paused', active: status === 'paused' },
                  { key: 'completed', label: 'Completed', active: status === 'completed' },
                ]
              : [{ key: 'archived', label: 'Archived', active: status === 'archived' }]),
          ].map((step, idx, arr) => (
            <React.Fragment key={step.key}>
              <span
                className={
                  step.active ? 'font-bold text-[#a3e635]' : 'text-neutral-500'
                }
              >
                {step.label}
              </span>
              {idx < arr.length - 1 && <span aria-hidden="true">→</span>}
            </React.Fragment>
          ))}
        </div>

        {/* Change / Approval Note + Action Buttons */}
        <div className="space-y-2 pt-1">
          <Input
            value={actionNote}
            onChange={(e) => setActionNote(e.target.value)}
            placeholder="Optional change summary or approval note (recorded in audit trail & version history)..."
            className="h-8 border-white/10 bg-[#050508] text-xs text-neutral-200 placeholder:text-neutral-500"
          />
          <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            onClick={() => void onSaveDraft(actionNote.trim() || undefined)}
            className="min-h-[40px] border-white/15 bg-white/5 text-xs text-white"
          >
            {saving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="mr-1.5 h-3.5 w-3.5" />
            )}
            Save Draft
          </Button>

          {(status === 'draft' || status === 'archived' || status === 'approved' || status === 'completed') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void executeWorkflow('submit_preview')}
              className="min-h-[40px] border-sky-400/25 bg-sky-500/10 text-xs text-sky-100 hover:bg-sky-500/20"
            >
              <Eye className="mr-1.5 h-3.5 w-3.5" />
              Submit for Review
            </Button>
          )}

          {status === 'preview' && reviewStage !== 'reviewed' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void executeWorkflow('mark_reviewed')}
              className="min-h-[40px] border-indigo-400/30 bg-indigo-500/15 text-xs text-indigo-100 hover:bg-indigo-500/25"
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Mark Reviewed
            </Button>
          )}

          {(status === 'preview' || status === 'published' || status === 'paused') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => void executeWorkflow('request_changes')}
              className="min-h-[40px] border-white/15 bg-white/[0.04] text-xs text-neutral-300"
            >
              Return to Draft
            </Button>
          )}

          {status === 'preview' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                setConfirmState({
                  action: 'approve',
                  title: `Approve ${entityTitle}`,
                  description:
                    'Approving confirms visual QA, copy accuracy, and security readiness before publication.',
                  confirmLabel: 'Grant Approval',
                })
              }
              className="min-h-[40px] border-emerald-400/35 bg-emerald-500/15 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/25"
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              Approve
            </Button>
          )}

          {supportsSchedule && (status === 'approved' || status === 'scheduled') && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={openScheduleModal}
              className="min-h-[40px] border-amber-400/30 bg-amber-500/10 text-xs text-amber-100 hover:bg-amber-500/20"
            >
              <Clock className="mr-1.5 h-3.5 w-3.5" />
              {status === 'scheduled' ? 'Reschedule' : 'Schedule Launch'}
            </Button>
          )}

          {(status === 'approved' || status === 'scheduled' || status === 'paused') && (
            <Button
              type="button"
              variant="lime"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                setConfirmState({
                  action: 'publish',
                  title: `${status === 'paused' ? 'Resume Active' : 'Publish'} ${entityTitle}`,
                  description: highImpact
                    ? 'This is a high-impact storefront update. Publishing updates live customer routes immediately and requires owner identity verification.'
                    : 'Publishing immediately activates this approved campaign on BRIELLE storefront channels and invalidates caches.',
                  confirmLabel: status === 'paused' ? 'Resume Active Now' : 'Publish Live Now',
                })
              }
              className="min-h-[40px] text-xs font-bold"
            >
              <Rocket className="mr-1.5 h-3.5 w-3.5" />
              {status === 'paused' ? 'Resume Active' : entityType === 'campaign' ? 'Activate Live' : 'Publish Live'}
            </Button>
          )}

          {entityType === 'campaign' && status === 'published' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                setConfirmState({
                  action: 'pause',
                  title: `Pause Campaign "${entityTitle}"?`,
                  description:
                    'Pausing stops live storefront placement immediately while keeping analytics and settings ready to resume.',
                  confirmLabel: 'Pause Campaign',
                })
              }
              className="min-h-[40px] border-orange-400/35 bg-orange-500/15 text-xs text-orange-100 hover:bg-orange-500/25"
            >
              Pause Campaign
            </Button>
          )}

          {entityType === 'campaign' &&
            (status === 'published' || status === 'paused' || status === 'scheduled') && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isBusy}
                onClick={() =>
                  setConfirmState({
                    action: 'complete',
                    title: `Mark "${entityTitle}" Completed?`,
                    description:
                      'Completed campaigns stop live distribution and preserve full campaign telemetry.',
                    confirmLabel: 'Complete Campaign',
                  })
                }
                className="min-h-[40px] border-purple-400/35 bg-purple-500/15 text-xs text-purple-100 hover:bg-purple-500/25"
              >
                Mark Completed
              </Button>
            )}

          {hasUnpublishedDraft && entityType === 'page' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                setConfirmState({
                  action: 'discard_draft',
                  title: `Discard private draft for ${entityTitle}?`,
                  description:
                    'Discarding resets your workspace back to the currently published live site without changing live visitor content.',
                  confirmLabel: 'Discard Private Draft',
                })
              }
              className="min-h-[40px] text-xs text-red-300 hover:bg-red-500/10 hover:text-red-200"
            >
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Discard Draft
            </Button>
          )}

          {status !== 'archived' && entityType !== 'brand' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={isBusy}
              onClick={() =>
                setConfirmState({
                  action: 'archive',
                  title: `Archive ${entityTitle}`,
                  description:
                    'Archiving removes this item from live storefront rendering while preserving version history.',
                  confirmLabel: 'Archive',
                })
              }
              className="min-h-[40px] text-xs text-neutral-400 hover:text-white"
            >
              <Archive className="mr-1.5 h-3.5 w-3.5" />
              Archive
            </Button>
          )}
          </div>
        </div>
      </div>

      <AdminConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={confirmState?.title ?? 'Confirm Workflow Action'}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Confirm'}
        busy={isBusy}
        onConfirm={async () => {
          if (!confirmState) return;
          const next = confirmState;
          setConfirmState(null);
          await executeWorkflow(next.action, {
            targetVersionNumber: next.targetVersionNumber,
          });
        }}
      />

      {/* Schedule Modal */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              Schedule Publication &amp; Expiry
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Approved experiences activate automatically at the launch timestamp and archive when expiry passes.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exp-schedule-start" className="text-xs text-neutral-300">
                Publish At
              </Label>
              <Input
                id="exp-schedule-start"
                type="datetime-local"
                value={scheduleStart}
                onChange={(e) => setScheduleStart(e.target.value)}
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-schedule-end" className="text-xs text-neutral-300">
                Auto-Expire At (Optional)
              </Label>
              <Input
                id="exp-schedule-end"
                type="datetime-local"
                value={scheduleEnd}
                onChange={(e) => setScheduleEnd(e.target.value)}
                className="border-white/15 bg-[#050508] text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setScheduleOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="lime"
                disabled={!scheduleStart || isBusy}
                onClick={() =>
                  void executeWorkflow('schedule', {
                    scheduledPublishAt: scheduleStart
                      ? new Date(scheduleStart).toISOString()
                      : null,
                    expiresAt: scheduleEnd ? new Date(scheduleEnd).toISOString() : null,
                  })
                }
              >
                Confirm Schedule
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Version History & Rollback Modal */}
      <Dialog open={versionsOpen} onOpenChange={setVersionsOpen}>
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-white">
              <History className="h-4 w-4 text-[#a3e635]" />
              Version History — {entityTitle}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Immutable snapshots recorded on every save, approval, publish, and rollback.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {versionsLoading ? (
              <div className="flex items-center justify-center py-8 text-xs text-neutral-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading version snapshots...
              </div>
            ) : versions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-400">
                No previous snapshots recorded yet for this item. Save a draft to create v1.
              </p>
            ) : (
              versions.map((ver) => (
                <div
                  key={ver.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#07070a] p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-white">
                        v{ver.versionNumber}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          (WORKFLOW_STATUS_CLASSES as Record<string, string>)[ver.workflowStatus] ??
                          WORKFLOW_STATUS_CLASSES.draft
                        }`}
                      >
                        {(WORKFLOW_STATUS_LABELS as Record<string, string>)[ver.workflowStatus] ??
                          ver.workflowStatus.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-neutral-300">
                      {ver.changeSummary || 'Snapshot recorded'}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-neutral-500">
                      <span>Saved: {new Date(ver.createdAt).toLocaleString()}</span>
                      {ver.approvedAt && (
                        <span>• Approved: {new Date(ver.approvedAt).toLocaleString()}</span>
                      )}
                      {ver.publishedAt && (
                        <span>• Published: {new Date(ver.publishedAt).toLocaleString()}</span>
                      )}
                      {ver.createdBy && <span>• Editor: {ver.createdBy.slice(0, 8)}</span>}
                      {ver.approvedBy && <span>• Approver: {ver.approvedBy.slice(0, 8)}</span>}
                      {ver.previousSnapshot && <span>• Rollback Baseline Saved</span>}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isBusy}
                    onClick={() => {
                      setConfirmState({
                        action: 'rollback',
                        title: `Roll back to v${ver.versionNumber}`,
                        description:
                          ver.workflowStatus === 'published'
                            ? `Restoring v${ver.versionNumber} will republish that snapshot immediately as v${version + 1} (requires owner verification).`
                            : `Restoring v${ver.versionNumber} loads that snapshot cleanly as a new draft v${version + 1}.`,
                        confirmLabel: `Restore v${ver.versionNumber}`,
                        targetVersionNumber: ver.versionNumber,
                      });
                    }}
                    className="shrink-0 border-white/15 bg-white/5 text-xs text-white"
                  >
                    <RotateCcw className="mr-1.5 h-3 w-3" />
                    Restore
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel={reauthLabel}
        onVerified={async () => {
          const fn = pendingReauthFnRef.current;
          pendingReauthFnRef.current = null;
          if (fn) await fn();
        }}
      />
    </>
  );
}
