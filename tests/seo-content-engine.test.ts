import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import test from 'node:test';
import {
  CONTENT_CATEGORIES,
  INITIAL_ARTICLE_BLUEPRINTS,
  buildArticleExcerpt,
  canTransitionArticleStatus,
  hasPublishableArticleFields,
  isValidEditorialSlug,
  normalizeEditorialSlug,
  parseStructuredMarkdown,
  type EditorialArticleRecord,
} from '../src/lib/seo/content-strategy.ts';
import {
  buildArticleDetailJsonLd,
  buildJournalIndexJsonLd,
} from '../src/lib/seo/json-ld.ts';
import {
  PUBLIC_CRAWL_ALLOW_PATHS,
  buildArticleMetadata,
} from '../src/lib/seo/site-config.ts';
import type { CatalogProduct } from '../src/lib/commerce/types.ts';
import {
  editorialArticleInputSchema,
  editorialArticlePatchSchema,
} from '../src/lib/seo/editorial-schema.ts';

function readWorkspace(relPath: string): string {
  return readFileSync(resolve(process.cwd(), relPath), 'utf8');
}

const SAMPLE_ARTICLE: EditorialArticleRecord = {
  id: 'art-1',
  title: 'Royal vs Golden vs Festive Box: Which BRIELLE Juice Package Fits Your Occasion?',
  seoTitle: 'Royal vs Golden vs Festive Box Comparison | BRIELLE JUICI PRESS',
  metaDescription:
    'Side-by-side factual comparison of THE ROYAL BOX (60 bottles), THE GOLDEN BOX (40 bottles), and THE FESTIVE BOX (24 bottles) in GHS.',
  slug: 'royal-vs-golden-vs-festive-box-comparison',
  category: 'product-education',
  excerpt: 'Compare bottle counts and GHS prices across all festive cold-pressed boxes.',
  contentMarkdown:
    '## Package Comparison\n\nCompare 24, 40, and 60 × 350ml bottles.\n\n- THE ROYAL BOX: 60 bottles\n- THE GOLDEN BOX: 40 bottles\n- THE FESTIVE BOX: 24 bottles',
  featuredImageUrl: '/products/the-royal-box.png',
  featuredImageAlt: 'BRIELLE JUICI PRESS festive cold-pressed boxes',
  authorName: 'BRIELLE JUICI PRESS Editorial',
  publisherName: 'BRIELLE JUICI PRESS',
  canonicalUrl: null,
  targetKeyword: 'BRIELLE juice boxes comparison',
  searchIntent: 'commercial',
  internalLinks: [{ label: 'Browse Menu', path: '/menu' }],
  relatedProductSlugs: ['the-royal-box', 'the-golden-box'],
  sources: [{ label: 'Codex Juice Standard', url: 'https://www.fao.org/' }],
  status: 'published',
  approvedBy: 'owner-1',
  approvedAt: '2026-12-20T12:00:00Z',
  createdBy: 'owner-1',
  publishedAt: '2026-12-21T09:00:00Z',
  createdAt: '2026-12-19T10:00:00Z',
  updatedAt: '2026-12-22T15:30:00Z',
};

const SAMPLE_PRODUCT: CatalogProduct = {
  id: 'prod-royal',
  name: 'THE ROYAL BOX',
  slug: 'the-royal-box',
  subtitle: '60 × 350ml Bottles',
  description: 'Flagship cold-pressed hamper.',
  category: 'Packages',
  price: 1499,
  stock: 20,
  status: 'In Stock',
  isBestSeller: true,
  isActive: true,
  ingredients: ['Pineapple', 'Mint'],
  nutrition: { calories: 118, carbs: 27, protein: 1, fat: 0 },
  image: '/products/the-royal-box.png',
  rating: 0,
  reviews: 0,
};

test('SEO Content Strategy covers 4 core categories and 20 unique grounded article blueprints', () => {
  assert.deepEqual(
    CONTENT_CATEGORIES.map((c) => c.id),
    ['brand', 'product-education', 'customer-info', 'informational']
  );
  assert.equal(INITIAL_ARTICLE_BLUEPRINTS.length, 20);

  const seenSlugs = new Set<string>();
  const seenTitles = new Set<string>();
  const seenKeywords = new Set<string>();

  for (const bp of INITIAL_ARTICLE_BLUEPRINTS) {
    assert.equal(isValidEditorialSlug(bp.slug), true, `Invalid blueprint slug: ${bp.slug}`);
    assert.ok(!seenSlugs.has(bp.slug), `Duplicate slug: ${bp.slug}`);
    assert.ok(!seenTitles.has(bp.title), `Duplicate title: ${bp.title}`);
    assert.ok(!seenKeywords.has(bp.targetKeyword), `Duplicate keyword: ${bp.targetKeyword}`);
    seenSlugs.add(bp.slug);
    seenTitles.add(bp.title);
    seenKeywords.add(bp.targetKeyword);

    assert.ok(bp.metaDescription.length >= 20);
    assert.ok(bp.internalLinks.length >= 2);
    for (const link of bp.internalLinks) {
      assert.ok(link.path.startsWith('/'), `Internal link must start with /: ${link.path}`);
    }

    const joined = JSON.stringify(bp);
    assert.doesNotMatch(
      joined,
      /\b(cures?|treats?|heals?|detoxifies?\s+organs|miracle)\b|Paystack|Telecel/i,
      `Blueprint #${bp.id} must avoid unsupported medical or obsolete payment claims`
    );
  }
});

test('Editorial workflow enforces mandatory review and approval prior to live publication', () => {
  assert.equal(canTransitionArticleStatus('draft', 'published', false), false);
  assert.equal(canTransitionArticleStatus('draft', 'published', true), false);
  assert.equal(canTransitionArticleStatus('in_review', 'published', false), false);
  assert.equal(canTransitionArticleStatus('in_review', 'approved', false), true);
  assert.equal(canTransitionArticleStatus('approved', 'published', false), false);
  assert.equal(canTransitionArticleStatus('approved', 'published', true), true);
  assert.equal(canTransitionArticleStatus('published', 'approved', true), true);

  assert.equal(normalizeEditorialSlug('Inside BRIELLE: Accra Craft!'), 'inside-brielle-accra-craft');

  const shortFields = hasPublishableArticleFields({
    title: 'Short',
    seoTitle: 'Short',
    metaDescription: 'Too short',
    slug: 'short',
    contentMarkdown: 'Outline only',
  });
  assert.equal(shortFields.ok, false);

  const validFields = hasPublishableArticleFields({
    ...SAMPLE_ARTICLE,
    contentMarkdown: `${SAMPLE_ARTICLE.contentMarkdown} Extra verified customer guidance reaching well beyond 120 characters for complete editorial publication.`,
  });
  assert.equal(validFields.ok, true);

  assert.ok(buildArticleExcerpt(SAMPLE_ARTICLE.contentMarkdown).length > 10);

  const blocks = parseStructuredMarkdown(
    '## Section Heading\n\nFirst paragraph line.\n\n### Subheading\n- Item one\n- Item two\n\n> Quoted callout'
  );
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['h2', 'paragraph', 'h3', 'list', 'quote']
  );
});

test('Article metadata and Article JSON-LD enforce published-only visibility and rich structured data', () => {
  assert.ok(PUBLIC_CRAWL_ALLOW_PATHS.includes('/journal'));
  assert.ok(PUBLIC_CRAWL_ALLOW_PATHS.includes('/journal/'));

  const draftMeta = buildArticleMetadata(
    { ...SAMPLE_ARTICLE, status: 'draft', approvedAt: null, publishedAt: null },
    SAMPLE_ARTICLE.slug
  );
  assert.equal((draftMeta.robots as { index?: boolean })?.index, false);

  const approvedUnpublishedMeta = buildArticleMetadata(
    { ...SAMPLE_ARTICLE, status: 'approved', publishedAt: null },
    SAMPLE_ARTICLE.slug
  );
  assert.equal((approvedUnpublishedMeta.robots as { index?: boolean })?.index, false);

  const invalidSlugMeta = buildArticleMetadata(SAMPLE_ARTICLE, '../bad-slug');
  assert.equal((invalidSlugMeta.robots as { index?: boolean })?.index, false);

  const liveMeta = buildArticleMetadata(SAMPLE_ARTICLE, SAMPLE_ARTICLE.slug);
  assert.equal((liveMeta.robots as { index?: boolean })?.index, true);
  assert.deepEqual(liveMeta.title, { absolute: SAMPLE_ARTICLE.seoTitle });
  assert.equal(liveMeta.openGraph?.title, SAMPLE_ARTICLE.seoTitle);
  assert.equal(liveMeta.alternates?.canonical, `/journal/${SAMPLE_ARTICLE.slug}`);
  assert.equal((liveMeta.openGraph as { type?: string })?.type, 'article');
  assert.equal((liveMeta.openGraph as { publishedTime?: string })?.publishedTime, SAMPLE_ARTICLE.publishedAt);

  const unbrandedMeta = buildArticleMetadata(
    { ...SAMPLE_ARTICLE, seoTitle: 'Accra Juice Delivery Guide' },
    SAMPLE_ARTICLE.slug
  );
  assert.equal(unbrandedMeta.title, 'Accra Juice Delivery Guide');
  assert.equal(unbrandedMeta.openGraph?.title, 'Accra Juice Delivery Guide | BRIELLE JUICI PRESS');

  assert.equal(
    buildArticleDetailJsonLd({ ...SAMPLE_ARTICLE, status: 'approved', publishedAt: null }, [SAMPLE_PRODUCT]),
    null
  );

  const liveJsonLd = buildArticleDetailJsonLd(SAMPLE_ARTICLE, [SAMPLE_PRODUCT]);
  assert.ok(liveJsonLd);
  const articleNode = liveJsonLd['@graph'].find((node) => node['@type'] === 'Article') as Record<
    string,
    unknown
  >;
  assert.ok(articleNode);
  assert.equal(articleNode.headline, SAMPLE_ARTICLE.title);
  assert.equal(articleNode.datePublished, SAMPLE_ARTICLE.publishedAt);
  assert.equal((articleNode.mentions as unknown[]).length, 1);

  const indexJsonLd = buildJournalIndexJsonLd([
    SAMPLE_ARTICLE,
    { ...SAMPLE_ARTICLE, id: 'draft-2', status: 'draft', approvedAt: null, publishedAt: null },
  ]);
  const collectionNode = indexJsonLd['@graph'].find(
    (node) => node['@type'] === 'CollectionPage'
  ) as Record<string, unknown>;
  assert.equal((collectionNode.mainEntity as { numberOfItems: number }).numberOfItems, 1);
});

test('SQL migration, editorial APIs, public journal routes, and admin studio preserve approval gating', () => {
  const migrationPath = 'supabase/migrations/0027_editorial_articles.sql';
  assert.equal(existsSync(resolve(process.cwd(), migrationPath)), true);
  const sql = readWorkspace(migrationPath);
  assert.match(sql, /editorial_articles_publish_requires_approval/);
  assert.match(sql, /status = 'published'\s+and approved_at is not null\s+and published_at is not null/i);
  assert.match(sql, /public\.is_manager\(\)/);
  assert.match(sql, /public\.is_staff\(\)/);

  const apiRoot = readWorkspace('src/app/api/editorial/route.ts');
  assert.match(apiRoot, /authorizeApi\(\{ permission: 'marketing\.read' \}\)/);
  assert.match(apiRoot, /authorizeApi\(\{ permission: 'marketing\.update' \}\)/);
  assert.match(apiRoot, /cannot be created directly as approved or published/i);

  const apiItem = readWorkspace('src/app/api/editorial/[id]/route.ts');
  assert.match(apiItem, /authorizeApi\(\{ permission: 'marketing\.update' \}\)/);

  const journalPage = readWorkspace('src/app/journal/page.tsx');
  assert.match(journalPage, /noIndex:\s*!hasPublished/);
  assert.match(journalPage, /getCachedPublishedArticles/);

  const articlePage = readWorkspace('src/app/journal/[slug]/page.tsx');
  assert.match(articlePage, /buildArticleMetadata/);
  assert.match(articlePage, /buildArticleDetailJsonLd/);
  assert.match(articlePage, /notFound\(\)/);

  const sitemapSrc = readWorkspace('src/app/sitemap.ts');
  assert.match(sitemapSrc, /getCachedPublishedArticles/);

  const llmsSrc = readWorkspace('src/app/llms.txt/route.ts');
  assert.match(llmsSrc, /getCachedPublishedArticles/);

  assert.equal(existsSync(resolve(process.cwd(), 'docs/SEO_CONTENT_STRATEGY.md')), true);
});

test('editorial PATCH schema leaves omitted fields undefined so workflow actions never wipe saved article copy', () => {
  const created = editorialArticleInputSchema.parse({
    title: 'Sample Cold-Pressed Juice Guide',
    seoTitle: 'Sample Cold-Pressed Juice Guide | BRIELLE',
    metaDescription: 'Factual overview of BRIELLE JUICI PRESS cold-pressed fruit boxes in Accra, Ghana.',
    slug: 'sample-cold-pressed-juice-guide',
    category: 'product-education',
  });
  assert.equal(created.contentMarkdown, '');
  assert.equal(created.initialStatus, 'draft');

  const patch = editorialArticlePatchSchema.parse({ action: 'publish' });
  assert.equal(patch.action, 'publish');
  for (const field of [
    'title',
    'seoTitle',
    'metaDescription',
    'slug',
    'category',
    'excerpt',
    'contentMarkdown',
    'featuredImageUrl',
    'featuredImageAlt',
    'authorName',
    'publisherName',
    'canonicalUrl',
    'targetKeyword',
    'searchIntent',
    'internalLinks',
    'relatedProductSlugs',
    'sources',
  ] as const) {
    assert.equal(patch[field], undefined, `Omitted PATCH field ${field} must stay undefined`);
  }
});
