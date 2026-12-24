import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  buildArticleExcerpt,
  canTransitionArticleStatus,
  hasPublishableArticleFields,
  isValidEditorialSlug,
  normalizeEditorialSlug,
  type ContentCategoryId,
  type EditorialArticleRecord,
  type EditorialLinkRef,
  type EditorialSourceRef,
  type EditorialStatus,
  type SearchIntent,
} from '@/lib/seo/content-strategy';

const categoryEnum = z.enum(['brand', 'product-education', 'customer-info', 'informational']);
const intentEnum = z.enum(['informational', 'commercial', 'transactional', 'navigational']);

const internalLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  path: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((value) => value.startsWith('/') && !value.startsWith('//'), {
      message: 'Internal links must be relative paths starting with /',
    }),
});

const sourceRefSchema = z.object({
  label: z.string().trim().min(1).max(120),
  url: z
    .string()
    .trim()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), {
      message: 'Source URLs must use HTTP or HTTPS',
    }),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (value) =>
      value === '' ||
      (value.startsWith('/') && !value.startsWith('//')) ||
      /^https:\/\//i.test(value),
    { message: 'Featured image must be a /relative asset path or HTTPS URL' }
  );

const safeCanonicalSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (value) =>
      value === '' ||
      (value.startsWith('/') && !value.startsWith('//')) ||
      /^https:\/\//i.test(value),
    { message: 'Canonical URL must be a /relative path or HTTPS URL' }
  );

export const editorialArticleInputSchema = z.object({
  title: z.string().trim().min(5).max(200),
  seoTitle: z.string().trim().min(5).max(160),
  metaDescription: z.string().trim().min(20).max(320),
  slug: z
    .string()
    .trim()
    .min(3)
    .max(140)
    .transform((value) => normalizeEditorialSlug(value))
    .refine((value) => isValidEditorialSlug(value), {
      message: 'Slug must contain lowercase letters, numbers, and hyphens',
    }),
  category: categoryEnum,
  excerpt: z.string().trim().max(400).optional().default(''),
  contentMarkdown: z.string().trim().max(50_000).optional().default(''),
  featuredImageUrl: safeImageUrlSchema.nullable().optional(),
  featuredImageAlt: z.string().trim().max(240).optional().default(''),
  authorName: z.string().trim().min(2).max(120).optional().default('BRIELLE JUICI PRESS Editorial'),
  publisherName: z.string().trim().min(2).max(120).optional().default('BRIELLE JUICI PRESS'),
  canonicalUrl: safeCanonicalSchema.nullable().optional(),
  targetKeyword: z.string().trim().max(160).optional().default(''),
  searchIntent: intentEnum.optional().default('informational'),
  internalLinks: z.array(internalLinkSchema).max(12).optional().default([]),
  relatedProductSlugs: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(120)
        .regex(/^[a-z0-9-]+$/i)
    )
    .max(8)
    .optional()
    .default([]),
  sources: z.array(sourceRefSchema).max(12).optional().default([]),
  initialStatus: z.enum(['draft', 'in_review']).optional().default('draft'),
});

export const editorialArticlePatchSchema = editorialArticleInputSchema
  .omit({ initialStatus: true })
  .partial()
  .extend({
    action: z
      .enum([
        'update',
        'submit_review',
        'approve',
        'publish',
        'unpublish',
        'archive',
        'restore_draft',
      ])
      .optional()
      .default('update'),
  });

export type EditorialArticleInput = z.infer<typeof editorialArticleInputSchema>;
export type EditorialArticlePatchInput = z.infer<typeof editorialArticlePatchSchema>;

interface EditorialRow {
  id: string;
  title: string;
  seo_title: string;
  meta_description: string;
  slug: string;
  category: ContentCategoryId;
  excerpt: string;
  content_markdown: string;
  featured_image_url: string | null;
  featured_image_alt: string;
  author_name: string;
  publisher_name: string;
  canonical_url: string | null;
  target_keyword: string;
  search_intent: SearchIntent;
  internal_links: EditorialLinkRef[] | null;
  related_product_slugs: string[] | null;
  sources: EditorialSourceRef[] | null;
  status: EditorialStatus;
  approved_by: string | null;
  approved_at: string | null;
  created_by: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

const EDITORIAL_COLUMNS = [
  'id',
  'title',
  'seo_title',
  'meta_description',
  'slug',
  'category',
  'excerpt',
  'content_markdown',
  'featured_image_url',
  'featured_image_alt',
  'author_name',
  'publisher_name',
  'canonical_url',
  'target_keyword',
  'search_intent',
  'internal_links',
  'related_product_slugs',
  'sources',
  'status',
  'approved_by',
  'approved_at',
  'created_by',
  'published_at',
  'created_at',
  'updated_at',
].join(',');

function client(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = String((error as { code?: unknown }).code ?? '');
  const message = String((error as { message?: unknown }).message ?? '');
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /editorial_articles/i.test(message) && /does not exist|could not find the table/i.test(message)
  );
}

function mapRow(row: EditorialRow): EditorialArticleRecord {
  return {
    id: row.id,
    title: row.title,
    seoTitle: row.seo_title,
    metaDescription: row.meta_description,
    slug: row.slug,
    category: row.category,
    excerpt: row.excerpt ?? '',
    contentMarkdown: row.content_markdown ?? '',
    featuredImageUrl: row.featured_image_url?.trim() ? row.featured_image_url.trim() : null,
    featuredImageAlt: row.featured_image_alt ?? '',
    authorName: row.author_name || 'BRIELLE JUICI PRESS Editorial',
    publisherName: row.publisher_name || 'BRIELLE JUICI PRESS',
    canonicalUrl: row.canonical_url?.trim() ? row.canonical_url.trim() : null,
    targetKeyword: row.target_keyword ?? '',
    searchIntent: row.search_intent ?? 'informational',
    internalLinks: Array.isArray(row.internal_links) ? row.internal_links : [],
    relatedProductSlugs: Array.isArray(row.related_product_slugs) ? row.related_product_slugs : [],
    sources: Array.isArray(row.sources) ? row.sources : [],
    status: row.status,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    createdBy: row.created_by,
    publishedAt: row.published_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class EditorialWorkflowError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export const getCachedPublishedArticles = cache(async (): Promise<EditorialArticleRecord[]> => {
  const supabase = client();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('editorial_articles')
      .select(EDITORIAL_COLUMNS)
      .eq('status', 'published')
      .not('approved_at', 'is', null)
      .not('published_at', 'is', null)
      .order('published_at', { ascending: false });

    if (error || !Array.isArray(data)) return [];
    return (data as unknown as EditorialRow[]).map(mapRow);
  } catch {
    return [];
  }
});

export const getCachedPublishedArticleBySlug = cache(
  async (slug: string): Promise<EditorialArticleRecord | null> => {
    if (!isValidEditorialSlug(slug)) return null;
    const supabase = client();
    if (!supabase) return null;

    try {
      const { data, error } = await supabase
        .from('editorial_articles')
        .select(EDITORIAL_COLUMNS)
        .eq('slug', slug.trim().toLowerCase())
        .eq('status', 'published')
        .not('approved_at', 'is', null)
        .not('published_at', 'is', null)
        .maybeSingle();

      if (error || !data) return null;
      return mapRow(data as unknown as EditorialRow);
    } catch {
      return null;
    }
  }
);

export const getCachedPublishedArticlesForProduct = cache(
  async (productSlug: string): Promise<EditorialArticleRecord[]> => {
    const clean = productSlug.trim().toLowerCase();
    if (!clean) return [];
    const articles = await getCachedPublishedArticles();
    return articles.filter((article) => article.relatedProductSlugs.includes(clean)).slice(0, 3);
  }
);

export async function listOperationalArticles(): Promise<{
  articles: EditorialArticleRecord[];
  schemaReady: boolean;
}> {
  const supabase = client();
  if (!supabase) {
    return { articles: [], schemaReady: false };
  }

  const { data, error } = await supabase
    .from('editorial_articles')
    .select(EDITORIAL_COLUMNS)
    .order('updated_at', { ascending: false });

  if (error) {
    if (isMissingTableError(error)) {
      return { articles: [], schemaReady: false };
    }
    throw new EditorialWorkflowError('Unable to load editorial articles', 500);
  }

  return {
    articles: Array.isArray(data) ? (data as unknown as EditorialRow[]).map(mapRow) : [],
    schemaReady: true,
  };
}

export async function getOperationalArticleById(id: string): Promise<EditorialArticleRecord | null> {
  const supabase = client();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from('editorial_articles')
    .select(EDITORIAL_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      throw new EditorialWorkflowError(
        'Editorial schema migration (0027_editorial_articles.sql) is not applied yet.',
        503
      );
    }
    throw new EditorialWorkflowError('Unable to load editorial article', 500);
  }

  return data ? mapRow(data as unknown as EditorialRow) : null;
}

export async function createEditorialArticleDraft(
  input: EditorialArticleInput,
  actorUserId: string
): Promise<EditorialArticleRecord> {
  const supabase = client();
  if (!supabase) {
    throw new EditorialWorkflowError('Database service is unavailable', 503);
  }

  const excerpt = input.excerpt.trim() || buildArticleExcerpt(input.contentMarkdown, input.metaDescription);
  const { data, error } = await supabase
    .from('editorial_articles')
    .insert({
      title: input.title,
      seo_title: input.seoTitle,
      meta_description: input.metaDescription,
      slug: input.slug,
      category: input.category,
      excerpt,
      content_markdown: input.contentMarkdown,
      featured_image_url: input.featuredImageUrl?.trim() ? input.featuredImageUrl.trim() : null,
      featured_image_alt: input.featuredImageAlt,
      author_name: input.authorName,
      publisher_name: input.publisherName,
      canonical_url: input.canonicalUrl?.trim() ? input.canonicalUrl.trim() : null,
      target_keyword: input.targetKeyword,
      search_intent: input.searchIntent,
      internal_links: input.internalLinks,
      related_product_slugs: input.relatedProductSlugs,
      sources: input.sources,
      status: input.initialStatus === 'in_review' ? 'in_review' : 'draft',
      approved_by: null,
      approved_at: null,
      created_by: actorUserId,
      published_at: null,
    })
    .select(EDITORIAL_COLUMNS)
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      throw new EditorialWorkflowError(
        'Editorial schema migration (0027_editorial_articles.sql) must be applied first.',
        503
      );
    }
    if (String((error as { code?: unknown }).code ?? '') === '23505') {
      throw new EditorialWorkflowError('An editorial article with this slug already exists.', 409);
    }
    throw new EditorialWorkflowError('Failed to create editorial draft', 500);
  }

  return mapRow(data as unknown as EditorialRow);
}

export async function updateEditorialArticle(
  id: string,
  patch: EditorialArticlePatchInput,
  actorUserId: string
): Promise<EditorialArticleRecord | null> {
  const supabase = client();
  if (!supabase) {
    throw new EditorialWorkflowError('Database service is unavailable', 503);
  }

  const existing = await getOperationalArticleById(id);
  if (!existing) return null;

  const merged = {
    title: patch.title ?? existing.title,
    seoTitle: patch.seoTitle ?? existing.seoTitle,
    metaDescription: patch.metaDescription ?? existing.metaDescription,
    slug: patch.slug ?? existing.slug,
    category: patch.category ?? existing.category,
    excerpt:
      patch.excerpt !== undefined
        ? patch.excerpt.trim() || buildArticleExcerpt(patch.contentMarkdown ?? existing.contentMarkdown, patch.metaDescription ?? existing.metaDescription)
        : existing.excerpt || buildArticleExcerpt(patch.contentMarkdown ?? existing.contentMarkdown, patch.metaDescription ?? existing.metaDescription),
    contentMarkdown: patch.contentMarkdown ?? existing.contentMarkdown,
    featuredImageUrl:
      patch.featuredImageUrl !== undefined
        ? patch.featuredImageUrl?.trim() || null
        : existing.featuredImageUrl,
    featuredImageAlt: patch.featuredImageAlt ?? existing.featuredImageAlt,
    authorName: patch.authorName ?? existing.authorName,
    publisherName: patch.publisherName ?? existing.publisherName,
    canonicalUrl:
      patch.canonicalUrl !== undefined
        ? patch.canonicalUrl?.trim() || null
        : existing.canonicalUrl,
    targetKeyword: patch.targetKeyword ?? existing.targetKeyword,
    searchIntent: patch.searchIntent ?? existing.searchIntent,
    internalLinks: patch.internalLinks ?? existing.internalLinks,
    relatedProductSlugs: patch.relatedProductSlugs ?? existing.relatedProductSlugs,
    sources: patch.sources ?? existing.sources,
  };

  let nextStatus: EditorialStatus = existing.status;
  let nextApprovedBy = existing.approvedBy;
  let nextApprovedAt = existing.approvedAt;
  let nextPublishedAt = existing.publishedAt;

  const nowIso = new Date().toISOString();

  switch (patch.action) {
    case 'update':
      break;
    case 'submit_review':
      nextStatus = 'in_review';
      break;
    case 'restore_draft':
      nextStatus = 'draft';
      nextApprovedBy = null;
      nextApprovedAt = null;
      nextPublishedAt = null;
      break;
    case 'approve':
      nextStatus = 'approved';
      nextApprovedBy = actorUserId;
      nextApprovedAt = nowIso;
      break;
    case 'publish': {
      const hasApproval = Boolean(existing.approvedAt);
      if (!canTransitionArticleStatus(existing.status, 'published', hasApproval)) {
        throw new EditorialWorkflowError(
          'Articles must be reviewed and explicitly approved before publishing.',
          409
        );
      }
      const readiness = hasPublishableArticleFields(merged);
      if (!readiness.ok) {
        throw new EditorialWorkflowError(readiness.reason, 400);
      }
      nextStatus = 'published';
      nextPublishedAt = existing.publishedAt ?? nowIso;
      break;
    }
    case 'unpublish':
      if (existing.status === 'published') {
        nextStatus = 'approved';
      }
      break;
    case 'archive':
      nextStatus = 'archived';
      break;
  }

  if (
    patch.action !== 'update' &&
    !canTransitionArticleStatus(existing.status, nextStatus, Boolean(nextApprovedAt))
  ) {
    throw new EditorialWorkflowError(
      `Cannot move article from ${existing.status} to ${nextStatus}.`,
      409
    );
  }

  const { data, error } = await supabase
    .from('editorial_articles')
    .update({
      title: merged.title,
      seo_title: merged.seoTitle,
      meta_description: merged.metaDescription,
      slug: merged.slug,
      category: merged.category,
      excerpt: merged.excerpt,
      content_markdown: merged.contentMarkdown,
      featured_image_url: merged.featuredImageUrl,
      featured_image_alt: merged.featuredImageAlt,
      author_name: merged.authorName,
      publisher_name: merged.publisherName,
      canonical_url: merged.canonicalUrl,
      target_keyword: merged.targetKeyword,
      search_intent: merged.searchIntent,
      internal_links: merged.internalLinks,
      related_product_slugs: merged.relatedProductSlugs,
      sources: merged.sources,
      status: nextStatus,
      approved_by: nextApprovedBy,
      approved_at: nextApprovedAt,
      published_at: nextPublishedAt,
    })
    .eq('id', id)
    .select(EDITORIAL_COLUMNS)
    .single();

  if (error) {
    if (String((error as { code?: unknown }).code ?? '') === '23505') {
      throw new EditorialWorkflowError('Another article already uses this URL slug.', 409);
    }
    throw new EditorialWorkflowError('Failed to update editorial article', 500);
  }

  return mapRow(data as unknown as EditorialRow);
}

export async function deleteEditorialArticle(id: string): Promise<boolean> {
  const supabase = client();
  if (!supabase) {
    throw new EditorialWorkflowError('Database service is unavailable', 503);
  }

  const { data, error } = await supabase
    .from('editorial_articles')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) {
      throw new EditorialWorkflowError(
        'Editorial schema migration (0027_editorial_articles.sql) must be applied first.',
        503
      );
    }
    throw new EditorialWorkflowError('Failed to delete editorial article', 500);
  }

  return Boolean(data);
}
