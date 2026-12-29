import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceAutomationActionSchema } from '@/lib/experience/schemas';
import {
  getAutomationDashboardState,
  listExperienceRoleAssignments,
  resolveAutomationAlert,
  runExperienceAutomationCycle,
  toggleAutomationJob,
} from '@/lib/experience/automation-engine';
import {
  assertActorExperienceCapability,
  getHomepagePublicityOperational,
  listExperienceCampaigns,
  listExperienceThemes,
} from '@/lib/experience/server';
import {
  detectScheduleOverlapConflicts,
  resolveCampaignOrchestration,
} from '@/lib/experience/orchestration-engine';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:automation-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [autoState, campaignsRes, themesRes, publicityRes, rolesRes] = await Promise.all([
      getAutomationDashboardState(),
      listExperienceCampaigns(),
      listExperienceThemes(),
      getHomepagePublicityOperational(),
      listExperienceRoleAssignments(),
    ]);

    const conflicts = detectScheduleOverlapConflicts(campaignsRes.campaigns, themesRes.themes);
    const orchestration = resolveCampaignOrchestration({
      campaigns: campaignsRes.campaigns,
      publicitySettings: publicityRes.publicity,
      routePath: '/',
    });

    return NextResponse.json(
      {
        ...autoState,
        conflicts,
        orchestration: {
          winningCampaignId: orchestration.winningCampaign?.id ?? null,
          winningCampaignTitle: orchestration.winningCampaign?.title ?? null,
          heroOverride: orchestration.heroOverride,
          landingPromo: orchestration.landingPromo,
          videoConfig: orchestration.videoConfig,
          featuredProductSlugs: orchestration.featuredProductSlugs,
          rankedCount: orchestration.rankedCampaigns.length,
        },
        roleAssignments: rolesRes.assignments,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:automation-write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'experience.automation',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    await assertActorExperienceCapability({
      userId: auth.userId,
      roles: auth.context.roles,
      capability: 'experience.automation',
    });

    const raw = await request.json().catch(() => null);
    const parsed = experienceAutomationActionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid automation command' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'run_now') {
      const run = await runExperienceAutomationCycle({
        triggerSource: 'manual_owner',
        actorId: auth.userId,
        requestedTasks: parsed.data.tasks,
      });
      return NextResponse.json({ run });
    }

    if (parsed.data.action === 'toggle_job') {
      const job = await toggleAutomationJob(
        parsed.data.jobKey,
        parsed.data.isEnabled,
        auth.userId
      );
      if (!job) return NextResponse.json({ error: 'Automation job not found' }, { status: 404 });
      return NextResponse.json({ job });
    }

    const alert = await resolveAutomationAlert(parsed.data.alertId, auth.userId);
    if (!alert) return NextResponse.json({ error: 'Alert not found' }, { status: 404 });
    return NextResponse.json({ alert });
  } catch (error) {
    return experienceApiError(error);
  }
}
