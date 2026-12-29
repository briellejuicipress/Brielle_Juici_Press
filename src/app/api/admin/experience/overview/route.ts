import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  getExperienceOverview,
  getHomepagePublicityOperational,
  listExperienceMediaAssets,
} from '@/lib/experience/server';
import { getAutomationDashboardState } from '@/lib/experience/automation-engine';
import { detectScheduleOverlapConflicts } from '@/lib/experience/orchestration-engine';
import { listSocialPostsOperational } from '@/lib/experience/social-posts';
import { listSocialAccountsOperational } from '@/lib/experience/social-integrations';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:overview', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [
      overview,
      socialPostsRes,
      socialAccountsRes,
      autoState,
      publicityRes,
      mediaRes,
    ] = await Promise.all([
      getExperienceOverview(),
      listSocialPostsOperational(),
      listSocialAccountsOperational(),
      getAutomationDashboardState().catch(() => ({
        jobs: [],
        runs: [],
        alerts: [],
        schemaReady: false,
      })),
      getHomepagePublicityOperational(),
      listExperienceMediaAssets(),
    ]);

    const conflicts = detectScheduleOverlapConflicts(overview.campaigns, overview.themes);
    const scheduledMedia = mediaRes.assets.filter(
      (a) => Boolean(a.scheduledStartAt || a.scheduledEndAt)
    );

    return NextResponse.json(
      {
        ...overview,
        publicitySettings: publicityRes.publicity,
        scheduledMedia,
        socialPosts: socialPostsRes.posts,
        socialAccountsCount: socialAccountsRes.accounts.filter(
          (a) => a.connectionStatus === 'connected'
        ).length,
        conflicts,
        automation: {
          jobs: autoState.jobs,
          latestRun: autoState.runs[0] ?? null,
          unresolvedAlertsCount: autoState.alerts.filter((a) => !a.isResolved).length,
        },
      },
      {
        headers: { 'Cache-Control': 'private, no-store' },
      }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}
