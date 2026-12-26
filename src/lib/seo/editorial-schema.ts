import { z } from 'zod';
import { isValidEditorialSlug, normalizeEditorialSlug } from './content-strategy.ts';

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

const editorialArticleBaseFields = {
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
  excerpt: z.string().trim().max(400),
  contentMarkdown: z.string().trim().max(50_000),
  featuredImageUrl: safeImageUrlSchema.nullable(),
  featuredImageAlt: z.string().trim().max(240),
  authorName: z.string().trim().min(2).max(120),
  publisherName: z.string().trim().min(2).max(120),
  canonicalUrl: safeCanonicalSchema.nullable(),
  targetKeyword: z.string().trim().max(160),
  searchIntent: intentEnum,
  internalLinks: z.array(internalLinkSchema).max(12),
  relatedProductSlugs: z
    .array(
      z
        .string()
        .trim()
        .min(1)
        .max(120)
        .regex(/^[a-z0-9-]+$/i)
    )
    .max(8),
  sources: z.array(sourceRefSchema).max(12),
};

export const editorialArticleInputSchema = z.object({
  ...editorialArticleBaseFields,
  excerpt: editorialArticleBaseFields.excerpt.optional().default(''),
  contentMarkdown: editorialArticleBaseFields.contentMarkdown.optional().default(''),
  featuredImageUrl: editorialArticleBaseFields.featuredImageUrl.optional(),
  featuredImageAlt: editorialArticleBaseFields.featuredImageAlt.optional().default(''),
  authorName: editorialArticleBaseFields.authorName
    .optional()
    .default('BRIELLE JUICI PRESS Editorial'),
  publisherName: editorialArticleBaseFields.publisherName
    .optional()
    .default('BRIELLE JUICI PRESS'),
  canonicalUrl: editorialArticleBaseFields.canonicalUrl.optional(),
  targetKeyword: editorialArticleBaseFields.targetKeyword.optional().default(''),
  searchIntent: editorialArticleBaseFields.searchIntent.optional().default('informational'),
  internalLinks: editorialArticleBaseFields.internalLinks.optional().default([]),
  relatedProductSlugs: editorialArticleBaseFields.relatedProductSlugs.optional().default([]),
  sources: editorialArticleBaseFields.sources.optional().default([]),
  initialStatus: z.enum(['draft', 'in_review']).optional().default('draft'),
});

// Partial update schema must stay free of field-level .default(...) values so omitted
// workflow actions like { action: 'publish' } never overwrite saved article fields.
export const editorialArticlePatchSchema = z
  .object(editorialArticleBaseFields)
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
