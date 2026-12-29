import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceExternalLaunchSchema } from '@/lib/experience/schemas';
import {
  listAdIntegrationsOperational,
} from '@/lib/experience/ad-integrations';
import {
  assertActorExperienceCapability,
  listExperienceCampaigns,
} from '@/lib/experience/server';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

/**
 * Budget-guarded external ad launch endpoint. Never claims external delivery without a real
 * OAuth-connected integration, explicit owner approval, spending limit checks, and confirmation.
 */
export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:ads-launch', 12, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'experience.publish',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'experience.ads.approve',
    });

    const raw = await request.json().catch(() => null);
    const parsed = experienceExternalLaunchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid paid launch confirmation' },
        { status: 400 }
      );
    }

    const [{ campaigns }, { integrations }] = await Promise.all([
      listExperienceCampaigns(),
      listAdIntegrationsOperational(),
    ]);

    const campaign = campaigns.find((c) => c.id === parsed.data.campaignId);
    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    if (
      campaign.status !== 'approved' &&
      campaign.status !== 'scheduled' &&
      campaign.status !== 'published'
    ) {
      return NextResponse.json(
        {
          error:
            'Campaign must complete Review and Owner Approval before paid platform launch.',
          code: 'APPROVAL_REQUIRED',
        },
        { status: 409 }
      );
    }

    const platform = integrations.find((i) => i.platform === parsed.data.platform);
    if (!platform || platform.connectionStatus !== 'connected' || !platform.hasStoredToken) {
      return NextResponse.json(
        {
          error: `${platform?.displayName ?? parsed.data.platform} is not OAuth-connected. Connect an official ad account before launching paid ads — website publicity remains independent.`,
          code: 'INTEGRATION_NOT_CONNECTED',
          blocked: true,
        },
        { status: 409 }
      );
    }

    const action = parsed.data.action ?? 'launch';

    if (action !== 'pause_paid') {
      if (platform.dailySpendLimit <= 0) {
        return NextResponse.json(
          {
            error:
              'Set a non-zero Daily Spending Limit on this ad platform integration before authorizing paid budget actions.',
            code: 'SPENDING_LIMIT_REQUIRED',
          },
          { status: 409 }
        );
      }

      if (parsed.data.dailyBudget > platform.dailySpendLimit) {
        return NextResponse.json(
          {
            error: `Requested daily budget (${parsed.data.dailyBudget}) exceeds the configured platform cap (${platform.dailySpendLimit}).`,
            code: 'BUDGET_CAP_EXCEEDED',
          },
          { status: 409 }
        );
      }

      if (
        campaign.spendingCapAmount > 0 &&
        parsed.data.dailyBudget > campaign.spendingCapAmount
      ) {
        return NextResponse.json(
          {
            error: `Requested daily budget (${parsed.data.dailyBudget}) exceeds the campaign spend cap (${campaign.spendingCapAmount}).`,
            code: 'CAMPAIGN_CAP_EXCEEDED',
          },
          { status: 409 }
        );
      }
    }

    await recordSecurityAudit(`experience.integration.paid_${action}`, {
      actorId: auth.userId,
      details: {
        campaignId: campaign.id,
        platform: parsed.data.platform,
        action,
        dailyBudget: parsed.data.dailyBudget,
      },
    });

    if (!platform.accountId) {
      return NextResponse.json(
        {
          error: `Configure an Ad Account ID for ${platform.displayName} before managing remote paid ad sets.`,
          code: 'AD_ACCOUNT_ID_REQUIRED',
        },
        { status: 409 }
      );
    }

    const actionVerb =
      action === 'pause_paid'
        ? 'Pausing remote paid ad sets'
        : action === 'increase_budget'
          ? 'Increasing remote paid ad budget'
          : action === 'modify_paid'
            ? 'Modifying remote paid campaign configuration'
            : 'Launching remote paid ad sets';

    return NextResponse.json(
      {
        error: `${actionVerb} requires an approved marketing API campaign ID linked in your Business Manager account. Local website publicity remains unaffected.`,
        code: 'UPSTREAM_API_PERMISSION_REQUIRED',
      },
      { status: 409 }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}
