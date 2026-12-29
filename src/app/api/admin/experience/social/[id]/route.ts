import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  experienceSocialPostPatchSchema,
  experienceSocialPostWorkflowSchema,
} from '@/lib/experience/schemas';
import {
  getSocialPostById,
  transitionSocialPostWorkflow,
  updateSocialPost,
} from '@/lib/experience/social-posts';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-item-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const post = await getSocialPostById(id);
    if (!post) return NextResponse.json({ error: 'Social post not found' }, { status: 404 });

    return NextResponse.json({ post }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-item-write', 40, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experienceSocialPostPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid social post update' },
        { status: 400 }
      );
    }

    const post = await updateSocialPost(id, parsed.data, auth.userId);
    if (!post) return NextResponse.json({ error: 'Social post not found' }, { status: 404 });

    return NextResponse.json({ post });
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'experience:social-workflow', 30, 60_000);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = experienceSocialPostWorkflowSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid social post workflow action' },
        { status: 400 }
      );
    }

    const action = parsed.data.action;
    const isDraftAction =
      action === 'submit_review' ||
      action === 'request_changes' ||
      action === 'duplicate';
    const needsReauth = action === 'publish_now' || action === 'retry';

    const auth = await authorizeApi({
      permission: isDraftAction ? 'experience.write' : 'experience.publish',
      requireOwner: !isDraftAction,
      requireRecentReauth: needsReauth,
    });
    if (!auth.ok) return auth.response;

    const post = await transitionSocialPostWorkflow({
      id,
      action,
      actorId: auth.userId,
      canApproveOrPublish: hasPermission(auth.context.roles, 'experience.publish'),
      isOwnerReauthed: needsReauth,
      scheduledAt: parsed.data.scheduledAt,
      timezone: parsed.data.timezone,
      platforms: parsed.data.platforms,
      changeSummary: parsed.data.changeSummary,
    });

    return NextResponse.json({ post });
  } catch (error) {
    return experienceApiError(error);
  }
}
