'use client';

import * as React from 'react';
import {
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AiCampaignAssistantResponse, AiCampaignTask } from '@/lib/experience/ai-campaign-assistant';
import type { ExperienceCampaignObjective } from '@/lib/experience/types';

interface AiAssistantProductOption {
  slug: string;
  name: string;
  category: string;
  price: number;
}

interface AiCampaignAssistantPanelProps {
  products: AiAssistantProductOption[];
  activeCampaignId?: string | null;
  objective: ExperienceCampaignObjective;
  onApplyToDraft: (patch: AiCampaignAssistantResponse['editableDraftPatch']) => void;
  onError: (msg: string | null) => void;
}

const AI_TASKS: ReadonlyArray<{ id: AiCampaignTask; label: string }> = [
  { id: 'campaign_ideas', label: 'Campaign Ideas & Full Draft' },
  { id: 'headlines_and_ctas', label: 'Headlines & CTA Copy' },
  { id: 'product_descriptions', label: 'Product Descriptions' },
  { id: 'ab_variations', label: 'A/B Testing Variations' },
  { id: 'audience_and_schedule', label: 'Audience & Schedule' },
  { id: 'content_calendar', label: 'Content Calendar Plan' },
  { id: 'social_captions', label: 'Social Media Captions' },
  { id: 'creative_direction', label: 'Creative Art Direction' },
  { id: 'performance_summary', label: 'Performance Summary' },
];

export function AiCampaignAssistantPanel({
  products,
  activeCampaignId,
  objective,
  onApplyToDraft,
  onError,
}: AiCampaignAssistantPanelProps) {
  const [task, setTask] = React.useState<AiCampaignTask>('campaign_ideas');
  const [productSlug, setProductSlug] = React.useState<string>(products[0]?.slug ?? '');
  const [customGoal, setCustomGoal] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [result, setResult] = React.useState<AiCampaignAssistantResponse | null>(null);

  const effectiveProductSlug = productSlug || products[0]?.slug || '';

  const runAssistant = async () => {
    setLoading(true);
    onError(null);
    try {
      const res = await fetch('/api/admin/experience/ads/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task,
          objective,
          productSlug: effectiveProductSlug || undefined,
          campaignId: activeCampaignId || undefined,
          customGoal,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        assistant?: AiCampaignAssistantResponse;
        error?: string;
      };
      if (!res.ok || !body.assistant) {
        onError(body.error ?? 'Failed to generate AI campaign suggestions.');
        return;
      }
      setResult(body.assistant);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
            <Sparkles className="h-3.5 w-3.5" />
            AI Campaign Assistant
          </h3>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            Generate grounded headlines, A/B variations, audiences, schedules, social copy, and connected telemetry summaries.
          </p>
        </div>
        {result && (
          <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-0.5 text-[10px] font-medium text-neutral-300">
            {result.generatorMode === 'llm_connected'
              ? 'Connected LLM + Brand Engine'
              : 'Brielle Grounded Brand Engine'}
          </span>
        )}
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 p-2.5 text-[11px] text-amber-100">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
        <span>
          AI output populates editable draft fields only — nothing publishes or spends budget without human review and owner authorization.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Assistant Task</Label>
          <select
            value={task}
            onChange={(e) => setTask(e.target.value as AiCampaignTask)}
            className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
          >
            {AI_TASKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-[11px] text-neutral-300">Product / Festive Blend Focus</Label>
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
                  {p.name} ({p.category} · GH₵ {p.price})
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Input
          value={customGoal}
          onChange={(e) => setCustomGoal(e.target.value)}
          placeholder="Optional note (e.g. Weekend East Legon bundle offer, zero sugar focus)..."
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
          Generate Suggestions
        </Button>
      </div>

      {result && (
        <div className="space-y-3 border-t border-white/10 pt-3 text-xs">
          {/* Performance Summary (Strictly connected data) */}
          <div className="rounded-xl border border-white/10 bg-[#050706] p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Performance Intelligence
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-neutral-300">
              {result.performanceSummary}
            </p>
          </div>

          {/* A/B Variants & Headlines */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {result.variants.map((v) => (
              <div
                key={v.id}
                className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#050706] p-3"
              >
                <div className="space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#a3e635]">
                    {v.label}
                  </span>
                  <p className="font-semibold text-white">{v.headline}</p>
                  <p className="text-[11px] text-neutral-400">{v.subheadline}</p>
                  <p className="text-[10px] text-neutral-500">CTA: {v.ctaLabel}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onApplyToDraft({
                      headline: v.headline,
                      subheadline: v.subheadline,
                      ctaLabel: v.ctaLabel,
                      aiVariants: result.variants,
                    })
                  }
                  className="mt-2 h-7 border-white/15 bg-white/5 text-[11px] text-white"
                >
                  Use Variant Copy in Draft
                </Button>
              </div>
            ))}
          </div>

          {/* Audiences & Schedule */}
          <div className="rounded-xl border border-white/10 bg-[#050706] p-3 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Recommended Segments &amp; Window
            </p>
            <p className="text-[11px] text-[#d9f99d]">
              Schedule: {result.scheduleSuggestion.recommendedWindow}
            </p>
            <ul className="space-y-1 text-[11px] text-neutral-300">
              {result.audienceSegments.map((seg) => (
                <li key={seg.label}>• {seg.label}</li>
              ))}
            </ul>
          </div>

          {/* Product Descriptions & Content Calendar */}
          {result.productDescriptions?.length > 0 && (
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#050706] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Grounded Catalog Product Descriptions
              </p>
              <div className="space-y-2">
                {result.productDescriptions.map((pd) => (
                  <div
                    key={pd.slug}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#090d0a] px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-white">
                        {pd.productName}
                        {pd.priceGhs !== null ? ` (GH₵ ${pd.priceGhs.toFixed(0)})` : ''}
                      </p>
                      <p className="text-[11px] text-neutral-400">{pd.longDescription}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        onApplyToDraft({
                          body: pd.longDescription,
                          subheadline: pd.shortBlurb,
                          landingPath: `/catalog/${pd.slug}`,
                        })
                      }
                      className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                    >
                      Use Product Copy
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.contentCalendarSuggestions?.length > 0 && (
            <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#050706] p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Recommended Multi-Day Content Calendar
              </p>
              {result.contentCalendarSuggestions.map((slot) => (
                <p key={slot.dayLabel} className="text-[11px] text-neutral-300">
                  <strong className="text-[#a3e635]">{slot.dayLabel}:</strong> {slot.headline} ({slot.channel}) — CTA: <em>{slot.ctaLabel}</em>
                </p>
              ))}
            </div>
          )}

          {/* Social Captions */}
          <div className="rounded-xl border border-white/10 bg-[#050706] p-3 space-y-1.5">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Social Media Captions &amp; Creative Direction
            </p>
            {result.socialCaptions.map((sc) => (
              <p key={sc.channel} className="text-[11px] text-neutral-300">
                <strong className="uppercase text-white">{sc.channel}:</strong> {sc.caption}{' '}
                <span className="text-[#a3e635]">{sc.hashtags.join(' ')}</span>
              </p>
            ))}
            <p className="pt-1 text-[11px] text-neutral-400">
              Art Direction: {result.creativeDirections[0]}
            </p>
          </div>

          <Button
            type="button"
            variant="lime"
            size="sm"
            onClick={() => onApplyToDraft(result.editableDraftPatch)}
            className="w-full text-xs font-bold"
          >
            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
            Load Complete Suggestion Package into Editable Draft
          </Button>
        </div>
      )}
    </div>
  );
}
