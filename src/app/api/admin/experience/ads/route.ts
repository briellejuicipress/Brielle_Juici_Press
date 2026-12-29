import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { listProducts } from '@/lib/commerce/catalog';
import { rateLimit } from '@/lib/security/rate-limit';
import { experiencePublicityPatchSchema } from '@/lib/experience/schemas';
import {
  getHomepagePublicityOperational,
  listExperienceCampaigns,
  listExperienceMediaAssets,
  updateHomepagePublicitySettings,
} from '@/lib/experience/server';
import {
  listAdIntegrationsOperational,
  listCampaignAdMetrics,
} from '@/lib/experience/ad-integrations';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:ads-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [campaignsRes, publicityRes, metricsRes, integrationsRes, mediaRes, products] =
      await Promise.all([
        listExperienceCampaigns(),
        getHomepagePublicityOperational(),
        listCampaignAdMetrics(),
        listAdIntegrationsOperational(),
        listExperienceMediaAssets(),
        listProducts().catch(() => []),
      ]);

    const campaigns = campaignsRes.campaigns;
    const countsByStatus = {
      draft: campaigns.filter((c) => c.status === 'draft').length,
      review: campaigns.filter((c) => c.status === 'preview').length,
      approved: campaigns.filter((c) => c.status === 'approved').length,
      scheduled: campaigns.filter((c) => c.status === 'scheduled').length,
      active: campaigns.filter((c) => c.status === 'published').length,
      paused: campaigns.filter((c) => c.status === 'paused').length,
      completed: campaigns.filter((c) => c.status === 'completed').length,
      archived: campaigns.filter((c) => c.status === 'archived').length,
    };

    return NextResponse.json(
      {
        campaigns,
        countsByStatus,
        publicitySettings: publicityRes.publicity,
        metrics: metricsRes.metrics,
        integrations: integrationsRes.integrations,
        creatives: mediaRes.assets,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          category: p.category,
          price: p.price,
          image: p.image,
          isBestSeller: p.isBestSeller,
        })),
        schemaReady:
          campaignsRes.schemaReady &&
          publicityRes.schemaReady &&
          metricsRes.schemaReady &&
          integrationsRes.schemaReady,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:ads-publicity-write', 30, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json().catch(() => null);
    const parsed = experiencePublicityPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid publicity settings' },
        { status: 400 }
      );
    }

    const modifiesSpendLimits =
      parsed.data.dailySpendLimitGhs !== undefined ||
      parsed.data.monthlySpendLimitGhs !== undefined ||
      parsed.data.requireOwnerSpendApproval !== undefined;

    const auth = await authorizeApi({
      permission: modifiesSpendLimits ? 'experience.publish' : 'experience.write',
      requireOwner: modifiesSpendLimits,
      requireRecentReauth: modifiesSpendLimits,
    });
    if (!auth.ok) return auth.response;

    const publicitySettings = await updateHomepagePublicitySettings(parsed.data, auth.userId);
    return NextResponse.json({ publicitySettings });
  } catch (error) {
    return experienceApiError(error);
  }
}
