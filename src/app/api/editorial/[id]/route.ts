import { NextRequest, NextResponse } from 'next/server';
import { authorizeApi } from '@/lib/api-auth';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  EditorialWorkflowError,
  deleteEditorialArticle,
  editorialArticlePatchSchema,
  getCachedPublishedArticles,
  getOperationalArticleById,
  updateEditorialArticle,
} from '@/lib/seo/editorial';
import { commerceError } from '@/lib/commerce/api-error';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'editorial:read', 120, 60_000);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const operational = new URL(request.url).searchParams.get('operational') === 'true';

    if (operational) {
      const auth = await authorizeApi({ permission: 'marketing.read' });
      if (!auth.ok) return auth.response;
      const article = await getOperationalArticleById(id);
      if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
      return NextResponse.json({ article }, { headers: { 'Cache-Control': 'private, no-store' } });
    }

    const published = await getCachedPublishedArticles();
    const article = published.find((entry) => entry.id === id || entry.slug === id) ?? null;
    if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    return NextResponse.json({ article });
  } catch (error) {
    if (error instanceof EditorialWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return commerceError(error);
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'editorial:write', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const rawBody = await request.json().catch(() => null);
    const parsed = editorialArticlePatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Invalid editorial update details' },
        { status: 400 }
      );
    }

    const article = await updateEditorialArticle(id, parsed.data, auth.userId);
    if (!article) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    return NextResponse.json({ article });
  } catch (error) {
    if (error instanceof EditorialWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return commerceError(error);
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  const limited = await rateLimit(request, 'editorial:write', 20, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({ permission: 'marketing.update' });
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    const deleted = await deleteEditorialArticle(id);
    if (!deleted) return NextResponse.json({ error: 'Article not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof EditorialWorkflowError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return commerceError(error);
  }
}
