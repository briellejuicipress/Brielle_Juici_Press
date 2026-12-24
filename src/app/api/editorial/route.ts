import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  EditorialWorkflowError,
  createEditorialArticleDraft,
  editorialArticleInputSchema,
  getCachedPublishedArticles,
  listOperationalArticles,
} from '@/lib/seo/editorial';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

const querySchema = z.object({
  category: z.string().trim().max(60).optional(),
  operational: z.enum(['true', 'false']).optional(),
});

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'editorial:read', 120, 60_000);
  if (limited) return limited;

  try {
    const parsed = querySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid editorial query' }, { status: 400 });
    }

    const operational = parsed.data.operational === 'true';
    if (operational) {
      const auth = await authorizeApi({ permission: 'marketing.read' });
      if (!auth.ok) return auth.response;
      const result = await listOperationalArticles();
      const filtered = parsed.data.category
        ? result.articles.filter((a) => a.category === parsed.data.category)
        : result.articles;
      return NextResponse.json(
        { articles: filtered, schemaReady: result.schemaReady },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const articles = await getCachedPublishedArticles();
    const filtered = parsed.data.category
      ? articles.filter((a) => a.category === parsed.data.category)
      : articles;
    return NextResponse.json({ articles: filtered });
  } catch (error) {
    if (error instanceof EditorialWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return commerceError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'editorial:write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const rawBody = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json({ error: 'Invalid JSON request body' }, { status: 400 });
    }

    if (rawBody.status === 'published' || rawBody.status === 'approved') {
      return NextResponse.json(
        { error: 'Articles cannot be created directly as approved or published.' },
        { status: 400 }
      );
    }

    const parsed = editorialArticleInputSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid editorial article input' },
        { status: 400 }
      );
    }

    const article = await createEditorialArticleDraft(parsed.data, auth.userId);
    return NextResponse.json({ article }, { status: 201 });
  } catch (error) {
    if (error instanceof EditorialWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return commerceError(error);
  }
}
