import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import { hasPermission } from '@/lib/auth/permissions';
import { experienceWorkflowTransitionSchema } from '@/lib/experience/schemas';
import {
  assertActorExperienceCapability,
  getExperiencePageById,
  listExperienceCampaigns,
  transitionExperienceWorkflow,
} from '@/lib/experience/server';
import { isHighImpactExperienceMutation } from '@/lib/experience/workflow';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:workflow', 40, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json().catch(() => null);
    const parsed = experienceWorkflowTransitionSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid workflow request' },
        { status: 400 }
      );
    }

    const { entityType, entityId, action } = parsed.data;
    const isDraftStageAction =
      action === 'submit_preview' ||
      action === 'mark_reviewed' ||
      action === 'request_changes' ||
      action === 'discard_draft';

    // Always enforce authentication + base role authorization before any DB lookup
    const baseAuth = await authorizeApi({
      permission: isDraftStageAction ? 'experience.write' : 'experience.publish',
      requireOwner: !isDraftStageAction,
    });
    if (!baseAuth.ok) return baseAuth.response;

    await assertActorExperienceCapability({
      userId: baseAuth.userId,
      roles: baseAuth.context.roles,
      capability:
        action === 'submit_preview'
          ? 'experience.submit_draft'
          : action === 'mark_reviewed' || action === 'request_changes'
            ? 'experience.review'
            : action === 'approve'
              ? 'experience.approve'
              : entityType === 'brand' && action === 'publish'
                ? 'experience.brand'
                : 'experience.publish',
    });

    let requiresReauth = isHighImpactExperienceMutation({ entityType, action });

    if (!requiresReauth && (action === 'publish' || action === 'schedule' || action === 'rollback')) {
      if (entityType === 'page') {
        const page = await getExperiencePageById(entityId);
        if (page) {
          requiresReauth = isHighImpactExperienceMutation({
            entityType: 'page',
            action,
            routePath: page.routePath,
            requiresHighImpactApproval: page.requiresHighImpactApproval,
          });
        }
      } else if (entityType === 'campaign') {
        const { campaigns } = await listExperienceCampaigns();
        const camp = campaigns.find((c) => c.id === entityId);
        if (camp) {
          requiresReauth = isHighImpactExperienceMutation({
            entityType: 'campaign',
            action,
            isHighImpact: camp.isHighImpact,
            kind: camp.kind,
          });
        }
      }
    }

    let finalAuth = baseAuth;
    if (requiresReauth) {
      const reauth = await authorizeApi({
        permission: 'experience.publish',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!reauth.ok) return reauth.response;
      finalAuth = reauth;
    }

    const canApproveOrPublish = hasPermission(finalAuth.context.roles, 'experience.publish');
    const result = await transitionExperienceWorkflow({
      entityType,
      entityId,
      action,
      actorId: finalAuth.userId,
      canApproveOrPublish,
      isOwnerReauthed: requiresReauth ? true : canApproveOrPublish,
      scheduledPublishAt: parsed.data.scheduledPublishAt,
      expiresAt: parsed.data.expiresAt,
      changeSummary: parsed.data.changeSummary,
      approvalNotes: parsed.data.approvalNotes,
      targetVersionNumber: parsed.data.targetVersionNumber,
    });

    return NextResponse.json({ workflow: result });
  } catch (error) {
    return experienceApiError(error);
  }
}
