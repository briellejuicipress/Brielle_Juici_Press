import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceSocialAiAssistantSchema } from '@/lib/experience/schemas';
import {
  getBrandSettingsOperational,
  listExperienceCampaigns,
} from '@/lib/experience/server';
import { generateAiSocialSuggestions } from '@/lib/experience/ai-social-assistant';
import {
  listSocialAccountsOperational,
  listSocialMetricsOperational,
} from '@/lib/experience/social-integrations';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:social-ai', 25, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const raw = await request.json().catch(() => null);
    const parsed = experienceSocialAiAssistantSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid AI social assistant request' },
        { status: 400 }
      );
    }

    const [brandRes, accountsRes, metricsRes, campaignsRes] = await Promise.all([
      getBrandSettingsOperational(),
      listSocialAccountsOperational(),
      listSocialMetricsOperational(),
      parsed.data.campaignId
        ? listExperienceCampaigns()
        : Promise.resolve({ campaigns: [], schemaReady: true }),
    ]);

    const campaign = parsed.data.campaignId
      ? campaignsRes.campaigns.find((c) => c.id === parsed.data.campaignId) ?? null
      : null;

    const assistant = await generateAiSocialSuggestions({
      task: parsed.data.task,
      targetPlatforms: parsed.data.targetPlatforms ?? ['instagram', 'facebook'],
      contentFormat: parsed.data.contentFormat,
      brand: brandRes.brand,
      accounts: accountsRes.accounts,
      metrics: metricsRes.metrics,
      campaign,
      productSlug: parsed.data.productSlug,
      sourceCopy: parsed.data.sourceCopy,
      customPrompt: parsed.data.customPrompt,
    });

    return NextResponse.json({ assistant });
  } catch (error) {
    return experienceApiError(error);
  }
}
