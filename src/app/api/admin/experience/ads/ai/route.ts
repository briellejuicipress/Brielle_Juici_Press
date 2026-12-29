import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceAiAssistantSchema } from '@/lib/experience/schemas';
import { listCampaignAdMetrics } from '@/lib/experience/ad-integrations';
import { listExperienceCampaigns } from '@/lib/experience/server';
import { generateAiCampaignSuggestions } from '@/lib/experience/ai-campaign-assistant';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:ads-ai', 25, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceAiAssistantSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid AI campaign prompt payload' },
        { status: 400 }
      );
    }

    const [{ campaigns }, { metrics }] = await Promise.all([
      listExperienceCampaigns(),
      listCampaignAdMetrics(parsed.data.campaignId),
    ]);

    const campaign = parsed.data.campaignId
      ? campaigns.find((c) => c.id === parsed.data.campaignId) ?? null
      : null;

    const assistant = await generateAiCampaignSuggestions({
      task: parsed.data.task,
      objective: parsed.data.objective,
      productSlug: parsed.data.productSlug,
      campaign,
      metrics,
      customGoal: parsed.data.customGoal,
    });

    return NextResponse.json({ assistant });
  } catch (error) {
    return experienceApiError(error);
  }
}
