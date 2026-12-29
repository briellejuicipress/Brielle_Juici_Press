'use client';

import * as React from 'react';
import {
  AlertCircle,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RotateCw,
  Send,
} from 'lucide-react';
import { AdminReauthDialog } from '@/components/auth/AdminReauthDialog';
import { Button } from '@/components/ui/button';
import {
  SOCIAL_FORMAT_LABELS,
  SUPPORTED_TIMEZONES,
} from '@/lib/experience/social-capabilities';
import type {
  ExperienceSocialPostRecord,
  SocialPostWorkflowStatus,
} from '@/lib/experience/types';

interface SocialContentCalendarPanelProps {
  posts: ExperienceSocialPostRecord[];
  campaigns: Array<{ id: string; title: string }>;
  onSelectPost: (post: ExperienceSocialPostRecord) => void;
  onRetryPost: (post: ExperienceSocialPostRecord) => Promise<void>;
  onDispatchDue: () => Promise<void>;
  busy: boolean;
}

const POST_STATUS_META: Record<
  SocialPostWorkflowStatus,
  { label: string; badgeClass: string }
> = {
  draft: { label: 'Draft', badgeClass: 'border-white/15 bg-white/5 text-neutral-300' },
  in_review: { label: 'In Review', badgeClass: 'border-sky-400/35 bg-sky-500/15 text-sky-200' },
  approved: {
    label: 'Approved',
    badgeClass: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-200',
  },
  scheduled: {
    label: 'Scheduled',
    badgeClass: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  },
  publishing: {
    label: 'Publishing...',
    badgeClass: 'border-sky-400/45 bg-sky-500/20 text-sky-100',
  },
  published: {
    label: 'Published',
    badgeClass: 'border-[#84cc16]/45 bg-[#84cc16]/15 text-[#d9f99d]',
  },
  partially_published: {
    label: 'Partial Publish',
    badgeClass: 'border-orange-400/40 bg-orange-500/15 text-orange-200',
  },
  failed: {
    label: 'Failed / Blocked',
    badgeClass: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
  },
  archived: {
    label: 'Archived',
    badgeClass: 'border-neutral-700 bg-neutral-900 text-neutral-500',
  },
};

function formatInTimezone(iso: string, tz: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return new Date(iso).toLocaleString();
  }
}

export function SocialContentCalendarPanel({
  posts,
  campaigns,
  onSelectPost,
  onRetryPost,
  onDispatchDue,
  busy,
}: SocialContentCalendarPanelProps) {
  const [cursorDate, setCursorDate] = React.useState(() => new Date());
  const [viewTz, setViewTz] = React.useState<string>('Africa/Accra');
  const [statusFilter, setStatusFilter] = React.useState<string>('all');
  const [reauthOpen, setReauthOpen] = React.useState(false);
  const pendingReauthRef = React.useRef<(() => Promise<void>) | null>(null);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const campaignTitleById = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const c of campaigns) map.set(c.id, c.title);
    return map;
  }, [campaigns]);

  const filteredPosts = React.useMemo(
    () =>
      posts.filter((p) => {
        if (statusFilter === 'all') return p.status !== 'archived';
        if (statusFilter === 'failed') {
          return p.status === 'failed' || p.status === 'partially_published';
        }
        return p.status === statusFilter;
      }),
    [posts, statusFilter]
  );

  const failedPosts = React.useMemo(
    () =>
      posts.filter((p) => p.status === 'failed' || p.status === 'partially_published'),
    [posts]
  );

  const postsByDay = new Map<number, ExperienceSocialPostRecord[]>();
  for (const post of filteredPosts) {
    const refIso = post.scheduledAt || post.publishedAt || post.updatedAt;
    if (!refIso) continue;
    const d = new Date(refIso);
    if (d.getFullYear() === year && d.getMonth() === month) {
      const dayNum = d.getDate();
      const existing = postsByDay.get(dayNum) ?? [];
      existing.push(post);
      postsByDay.set(dayNum, existing);
    }
  }

  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstDayOfWeek }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-5">
      {/* Failed Publishing Attention Alert */}
      {failedPosts.length > 0 && (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/10 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
              <AlertCircle className="h-4 w-4" />
              {failedPosts.length} Social Post Attempt(s) Require Attention or Retry
            </div>
          </div>
          <div className="space-y-1.5">
            {failedPosts.slice(0, 4).map((post) => (
              <div
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/20 bg-black/40 px-3 py-2 text-[11px]"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">{post.title}</p>
                  <p className="truncate text-rose-200/90">
                    {post.failureReason || 'Platform API rejected or lacked OAuth credentials.'}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => {
                    pendingReauthRef.current = async () => {
                      await onRetryPost(post);
                    };
                    void onRetryPost(post).catch(() => setReauthOpen(true));
                  }}
                  className="h-7 border-rose-400/35 bg-rose-500/15 text-[11px] text-rose-100"
                >
                  <RotateCw className="mr-1 h-3 w-3" />
                  Retry Dispatch
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Calendar Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursorDate(new Date(year, month - 1, 1))}
            className="h-8 border-white/15 bg-white/5 px-2.5 text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="min-w-[140px] text-center text-sm font-bold text-white">
            {cursorDate.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setCursorDate(new Date(year, month + 1, 1))}
            className="h-8 border-white/15 bg-white/5 px-2.5 text-white"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={viewTz}
            onChange={(e) => setViewTz(e.target.value)}
            aria-label="Calendar Display Timezone"
            className="h-8 rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {SUPPORTED_TIMEZONES.map((tz) => (
              <option key={tz} value={tz}>
                Timezone: {tz}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="lime"
            size="sm"
            disabled={busy}
            onClick={() => void onDispatchDue()}
            className="h-8 text-xs font-bold"
          >
            {busy ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="mr-1.5 h-3.5 w-3.5" />
            )}
            Dispatch Due Scheduled
          </Button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ['all', 'All Active'],
            ['draft', 'Drafts'],
            ['in_review', 'In Review'],
            ['approved', 'Approved'],
            ['scheduled', 'Scheduled'],
            ['published', 'Published'],
            ['failed', 'Failed / Partial'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setStatusFilter(id)}
            className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
              statusFilter === id
                ? 'border-[#84cc16]/55 bg-[#84cc16]/15 text-[#d9f99d]'
                : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Month Visual Calendar Grid */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0b0b0d] p-3">
        <div className="min-w-[680px]">
          <div className="grid grid-cols-7 gap-1.5 pb-2 text-center text-[10px] font-bold uppercase tracking-wider text-neutral-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((dayNum, idx) => {
              const items = dayNum ? postsByDay.get(dayNum) ?? [] : [];
              return (
                <div
                  key={idx}
                  className={`min-h-[96px] rounded-xl border p-1.5 ${
                    dayNum
                      ? 'border-white/10 bg-[#050806]'
                      : 'border-transparent bg-transparent'
                  }`}
                >
                  {dayNum && (
                    <>
                      <div className="mb-1 flex items-center justify-between text-[10px] font-semibold text-neutral-400">
                        <span>{dayNum}</span>
                        {items.length > 0 && (
                          <span className="rounded bg-[#84cc16]/15 px-1 text-[9px] text-[#a3e635]">
                            {items.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-1">
                        {items.slice(0, 3).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectPost(item)}
                            className={`w-full truncate rounded border px-1.5 py-0.5 text-left text-[9px] font-semibold transition hover:brightness-125 ${
                              POST_STATUS_META[item.status].badgeClass
                            }`}
                          >
                            {item.targetPlatforms[0]?.toUpperCase()}: {item.title}
                          </button>
                        ))}
                        {items.length > 3 && (
                          <p className="text-[9px] text-neutral-500">+{items.length - 3} more</p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chronological Timeline Cards */}
      <div className="space-y-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-neutral-300">
          <CalendarDays className="h-3.5 w-3.5 text-[#a3e635]" />
          Scheduled &amp; Queued Timeline ({filteredPosts.length})
        </p>
        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-8 text-center text-xs text-neutral-400">
            No social posts match this status filter.
          </div>
        ) : (
          filteredPosts.map((post) => {
            const meta = POST_STATUS_META[post.status];
            const linkedCampaign = post.campaignId ? campaignTitleById.get(post.campaignId) : null;
            return (
              <div
                key={post.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0b0b0d] p-3.5"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                    >
                      {meta.label}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                      {SOCIAL_FORMAT_LABELS[post.contentFormat]}
                    </span>
                    {post.targetPlatforms.map((plat) => (
                      <span
                        key={plat}
                        className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9px] font-bold uppercase text-neutral-200"
                      >
                        {plat}
                      </span>
                    ))}
                    {linkedCampaign && (
                      <span className="rounded border border-[#84cc16]/35 bg-[#84cc16]/10 px-1.5 py-0.5 text-[9px] font-semibold text-[#d9f99d]">
                        Campaign: {linkedCampaign}
                      </span>
                    )}
                  </div>
                  <p className="truncate text-sm font-bold text-white">{post.title}</p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
                    {post.scheduledAt && (
                      <span className="inline-flex items-center gap-1 text-amber-200">
                        <Clock className="h-3 w-3" />
                        {formatInTimezone(post.scheduledAt, viewTz)} ({viewTz})
                      </span>
                    )}
                    {post.failureReason && (
                      <span className="text-rose-300">Error: {post.failureReason}</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {(post.status === 'failed' || post.status === 'partially_published') && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void onRetryPost(post)}
                      className="h-8 border-rose-400/35 bg-rose-500/10 text-xs text-rose-200"
                    >
                      <RotateCw className="mr-1 h-3 w-3" />
                      Retry
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => onSelectPost(post)}
                    className="h-8 border-white/15 bg-white/5 text-xs text-white"
                  >
                    Open in Studio
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AdminReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        actionLabel="retry social media publishing"
        onVerified={async () => {
          const fn = pendingReauthRef.current;
          pendingReauthRef.current = null;
          if (fn) await fn();
        }}
      />
    </div>
  );
}
