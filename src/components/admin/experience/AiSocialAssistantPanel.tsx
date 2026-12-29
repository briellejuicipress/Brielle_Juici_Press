'use client';

import * as React from 'react';
import {
  CalendarPlus,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { AiSocialAssistantResponse, AiSocialTask } from '@/lib/experience/ai-social-assistant';
import type { SocialPlatform, SocialPostFormat } from '@/lib/experience/types';

interface AiSocialAssistantPanelProps {
  targetPlatforms: SocialPlatform[];
  contentFormat: SocialPostFormat;
  products: Array<{ slug: string; name: string; category: string; price: number }>;
  campaigns: Array<{ id: string; title: string }>;
  activeCampaignId?: string | null;
  onApplyToDraft: (patch: AiSocialAssistantResponse['editablePostPatch']) => void;
  onCreateWeeklyDrafts: (
    slots: AiSocialAssistantResponse['weeklyCalendarPlan']
  ) => Promise<void>;
  onError: (msg: string | null) => void;
}

const SOCIAL_AI_TASKS: ReadonlyArray<{ id: AiSocialTask; label: string }> = [
  { id: 'caption_generation', label: 'Platform Captions & CTAs' },
  { id: 'content_ideation', label: 'Content Ideation Angles' },
  { id: 'hashtag_suggestions', label: 'Hashtag Strategy' },
  { id: 'campaign_planning', label: 'Campaign Rollout Planning' },
  { id: 'content_repurposing', label: 'Content Repurposing Across Formats' },
  { id: 'video_descriptions', label: 'Reels / Shorts / Video Descriptions' },
  { id: 'creative_recommendations', label: 'Visual Creative Recommendations' },
  { id: 'weekly_content_calendar', label: '7-Day Weekly Content Calendar' },
  { id: 'performance_summary', label: 'Connected Engagement Summary' },
];

export function AiSocialAssistantPanel({
  targetPlatforms,
  contentFormat,
  products,
  campaigns,
  activeCampaignId,
  onApplyToDraft,
  onCreateWeeklyDrafts,
  onError,
}: AiSocialAssistantPanelProps) {
  const [task, setTask] = React.useState<AiSocialTask>('caption_generation');
  const [productSlug, setProductSlug] = React.useState<string>('');
  const [campaignId, setCampaignId] = React.useState<string>('');
  const [sourceCopy, setSourceCopy] = React.useState('');
  const [customPrompt, setCustomPrompt] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [savingCalendar, setSavingCalendar] = React.useState(false);
  const [result, setResult] = React.useState<AiSocialAssistantResponse | null>(null);

  const effectiveProductSlug = productSlug || products[0]?.slug || '';
  const effectiveCampaignId = campaignId || activeCampaignId || '';

  const runAssistant = async () => {
    setLoading(true);
    onError(null);
    try {
      const res = await fetch('/api/admin/experience/social/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task,
          targetPlatforms: targetPlatforms.length > 0 ? targetPlatforms : ['instagram'],
          contentFormat,
          productSlug: effectiveProductSlug || undefined,
          campaignId: effectiveCampaignId || undefined,
          sourceCopy,
          customPrompt,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        assistant?: AiSocialAssistantResponse;
        error?: string;
      };
      if (!res.ok || !body.assistant) {
        onError(body.error ?? 'Failed to generate AI social suggestions.');
        return;
      }
      setResult(body.assistant);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
            <Sparkles className="h-3.5 w-3.5" />
            AI Social Media Assistant
          </h3>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            Generate brand-grounded captions, hashtags, video scripts, repurposed variants, 7-day calendars, and verified performance summaries.
          </p>
        </div>
        {result && (
          <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[10px] text-neutral-300">
            {result.generatorMode === 'llm_connected'
              ? 'Connected LLM + Brand Engine'
              : 'Brielle Grounded Brand Engine'}
          </span>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
        <span>
          Human-in-the-loop safety: AI only populates editable drafts and weekly draft queues. Nothing is ever published externally without approval and owner confirmation.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">AI Capability</Label>
          <select
            value={task}
            onChange={(e) => setTask(e.target.value as AiSocialTask)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {SOCIAL_AI_TASKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Product Focus</Label>
          <select
            value={effectiveProductSlug}
            onChange={(e) => setProductSlug(e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {products.length === 0 ? (
              <option value="">All BRIELLE Blends</option>
            ) : (
              products.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name} (GH₵ {p.price})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Linked Campaign</Label>
          <select
            value={effectiveCampaignId}
            onChange={(e) => setCampaignId(e.target.value)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            <option value="">General Brand Storytelling</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {task === 'content_repurposing' && (
        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">
            Source Announcement or Blog Copy to Repurpose
          </Label>
          <Textarea
            rows={2}
            value={sourceCopy}
            onChange={(e) => setSourceCopy(e.target.value)}
            placeholder="Paste campaign announcement, article excerpt, or script to adapt across IG Reels, TikTok, Shorts, X, and Pinterest..."
            className="border-white/15 bg-[#050508] text-xs text-white"
          />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Input
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          placeholder="Optional direction (e.g. Weekend Cantonments delivery reminder, highlight soursop)..."
          className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
        />
        <Button
          type="button"
          variant="lime"
          size="sm"
          disabled={loading}
          onClick={() => void runAssistant()}
        >
          {loading ? (
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
          ) : (
            <Wand2 className="mr-1.5 h-3.5 w-3.5" />
          )}
          Generate AI Output
        </Button>
      </div>

      {result && (
        <div className="space-y-4 border-t border-white/10 pt-4 text-xs">
          {/* Performance Audit */}
          <div className="rounded-xl border border-white/10 bg-black/40 p-3">
            <p className="font-bold text-white">Verified Performance Audit</p>
            <p className="mt-1 text-neutral-300">{result.performanceSummary}</p>
          </div>

          {/* Platform-tailored Captions */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {result.platformCaptions.map((item) => (
              <div
                key={item.platform}
                className="rounded-xl border border-white/10 bg-[#050508] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-bold uppercase text-[#a3e635]">{item.platform}</span>
                  <span className="text-neutral-400">
                    {item.charCount}/{item.maxLimit} chars
                  </span>
                </div>
                <p className="whitespace-pre-line text-[11px] text-neutral-200">{item.caption}</p>
              </div>
            ))}
          </div>

          {/* Video & Creative Recommendations */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#050508] p-3 space-y-1.5">
              <p className="font-bold text-white">Video Title &amp; Spoken Hook</p>
              <p className="text-[11px] font-semibold text-[#d9f99d]">{result.videoCopy.title}</p>
              <p className="text-[11px] text-neutral-300">Hook: {result.videoCopy.hook}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#050508] p-3 space-y-1">
              <p className="font-bold text-white">Creative &amp; Format Direction</p>
              {result.creativeRecommendations.slice(0, 3).map((rec, idx) => (
                <p key={idx} className="text-[11px] text-neutral-300">
                  • {rec}
                </p>
              ))}
            </div>
          </div>

          {/* Weekly Content Calendar Plan */}
          <div className="rounded-xl border border-white/10 bg-[#050508] p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-white">7-Day Multi-Platform Content Calendar</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={savingCalendar}
                onClick={async () => {
                  setSavingCalendar(true);
                  try {
                    await onCreateWeeklyDrafts(result.weeklyCalendarPlan);
                  } finally {
                    setSavingCalendar(false);
                  }
                }}
                className="h-7 border-[#84cc16]/45 bg-[#84cc16]/15 text-[11px] font-semibold text-[#d9f99d]"
              >
                {savingCalendar ? (
                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                ) : (
                  <CalendarPlus className="mr-1 h-3 w-3" />
                )}
                Save 7 Editable Drafts to Calendar
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {result.weeklyCalendarPlan.map((slot, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-white/10 bg-[#0b0b0d] p-2.5 space-y-1 text-[10px]"
                >
                  <p className="font-bold text-[#a3e635]">
                    {slot.dayLabel} · {slot.suggestedTimeAccra}
                  </p>
                  <p className="font-semibold uppercase text-neutral-300">
                    {slot.platform} · {slot.contentFormat.replace(/_/g, ' ')}
                  </p>
                  <p className="text-white line-clamp-2">{slot.title}</p>
                </div>
              ))}
            </div>
          </div>

          <Button
            type="button"
            variant="lime"
            size="sm"
            onClick={() => onApplyToDraft(result.editablePostPatch)}
            className="w-full text-xs font-bold"
          >
            Load Suggested Title, Caption, Video Copy &amp; Hashtags into Editable Draft
          </Button>
        </div>
      )}
    </div>
  );
}
