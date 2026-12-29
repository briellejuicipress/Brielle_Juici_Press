import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { listProducts } from '@/lib/commerce/catalog';
import { rateLimit } from '@/lib/security/rate-limit';
import { experienceSocialPostCreateSchema } from '@/lib/experience/schemas';
import {
  getBrandSettingsOperational,
  listExperienceCampaigns,
  listExperienceMediaAssets,
  listExperienceTemplates,
  listExperienceThemes,
  listRecentAuditLogs,
} from '@/lib/experience/server';
import {
  listSocialAccountsOperational,
  listSocialMetricsOperational,
} from '@/lib/experience/social-integrations';
import {
  createSocialPost,
  createWeeklySocialDraftsFromAi,
  dispatchDueScheduledSocialPosts,
  listSocialPostsOperational,
} from '@/lib/experience/social-posts';
import { SOCIAL_PLATFORMS, SOCIAL_POST_FORMATS } from '@/lib/experience/types';
import { experienceApiError } from '@/lib/experience/api-helper';

export const dynamic = 'force-dynamic';

const weeklyCalendarDraftsSchema = z.object({
  mode: z.literal('create_weekly_drafts'),
  campaignId: z.string().uuid().nullable().optional(),
  productSlug: z.string().trim().max(120).nullable().optional(),
  slots: z
    .array(
      z.object({
        dayLabel: z.string().trim().min(1).max(80),
        suggestedTimeAccra: z.string().trim().min(3).max(16),
        platform: z.enum(SOCIAL_PLATFORMS),
        contentFormat: z.enum(SOCIAL_POST_FORMATS),
        title: z.string().trim().min(2).max(160),
        caption: z.string().max(63206),
        hashtags: z.array(z.string().trim().min(1).max(60)).max(30),
        ctaLabel: z.string().trim().max(60),
        ctaUrl: z.string().trim().min(1).max(400),
      })
    )
    .min(1)
    .max(14),
});

const dispatchDueSchema = z.object({
  mode: z.literal('dispatch_due'),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:social-read', 90, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'experience.read' });
    if (!auth.ok) return auth.response;

    const [
      postsRes,
      accountsRes,
      metricsRes,
      campaignsRes,
      mediaRes,
      brandRes,
      themesRes,
      templatesRes,
      auditLogs,
      products,
    ] = await Promise.all([
      listSocialPostsOperational(),
      listSocialAccountsOperational(),
      listSocialMetricsOperational(),
      listExperienceCampaigns(),
      listExperienceMediaAssets(),
      getBrandSettingsOperational(),
      listExperienceThemes(),
      listExperienceTemplates(),
      listRecentAuditLogs(40),
      listProducts().catch(() => []),
    ]);

    const posts = postsRes.posts;
    const activeTheme =
      themesRes.themes.find((t) => t.isActive) ?? themesRes.themes[0] ?? null;

    const countsByStatus = {
      draft: posts.filter((p) => p.status === 'draft').length,
      inReview: posts.filter((p) => p.status === 'in_review').length,
      approved: posts.filter((p) => p.status === 'approved').length,
      scheduled: posts.filter((p) => p.status === 'scheduled').length,
      published: posts.filter((p) => p.status === 'published' || p.status === 'partially_published')
        .length,
      failed: posts.filter((p) => p.status === 'failed' || p.status === 'partially_published')
        .length,
      archived: posts.filter((p) => p.status === 'archived').length,
    };

    const socialAuditLogs = auditLogs.filter(
      (log) => log.entityType === 'social_post' || log.entityType === 'social_account'
    );

    return NextResponse.json(
      {
        posts,
        accounts: accountsRes.accounts,
        metrics: metricsRes.metrics,
        campaigns: campaignsRes.campaigns.map((c) => ({
          id: c.id,
          slug: c.slug,
          kind: c.kind,
          title: c.title,
          headline: c.headline,
          status: c.status,
          ctaLabel: c.ctaLabel,
          ctaHref: c.ctaHref,
          imageUrl: c.imageUrl,
          videoUrl: c.videoUrl,
        })),
        mediaAssets: mediaRes.assets,
        brand: brandRes.brand,
        activeTheme,
        templates: templatesRes.templates,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          slug: p.slug,
          category: p.category,
          price: p.price,
          image: p.image,
          isBestSeller: p.isBestSeller,
        })),
        auditLogs: socialAuditLogs,
        countsByStatus,
        schemaReady:
          postsRes.schemaReady && accountsRes.schemaReady && metricsRes.schemaReady,
      },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return experienceApiError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'experience:social-write', 30, 60_000);
  if (limited) return limited;

  try {
    const raw = await request.json().catch(() => null);

    if (raw && typeof raw === 'object' && (raw as { mode?: unknown }).mode === 'dispatch_due') {
      const parsedDispatch = dispatchDueSchema.safeParse(raw);
      if (!parsedDispatch.success) {
        return NextResponse.json({ error: 'Invalid dispatch payload' }, { status: 400 });
      }
      const auth = await authorizeApi({
        permission: 'experience.publish',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!auth.ok) return auth.response;
      if (!hasPermission(auth.context.roles, 'experience.publish')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const result = await dispatchDueScheduledSocialPosts(auth.userId);
      return NextResponse.json(result);
    }

    const auth = await authorizeApi({ permission: 'experience.write' });
    if (!auth.ok) return auth.response;

    if (
      raw &&
      typeof raw === 'object' &&
      (raw as { mode?: unknown }).mode === 'create_weekly_drafts'
    ) {
      const parsedWeekly = weeklyCalendarDraftsSchema.safeParse(raw);
      if (!parsedWeekly.success) {
        return NextResponse.json(
          { error: parsedWeekly.error.issues[0]?.message ?? 'Invalid weekly draft plan' },
          { status: 400 }
        );
      }
      const posts = await createWeeklySocialDraftsFromAi({
        slots: parsedWeekly.data.slots,
        actorId: auth.userId,
        campaignId: parsedWeekly.data.campaignId ?? null,
        productSlug: parsedWeekly.data.productSlug ?? null,
      });
      return NextResponse.json({ posts }, { status: 201 });
    }

    const parsed = experienceSocialPostCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid social post draft payload' },
        { status: 400 }
      );
    }

    const post = await createSocialPost(parsed.data, auth.userId);
    return NextResponse.json({ post }, { status: 201 });
  } catch (error) {
    return experienceApiError(error);
  }
}
