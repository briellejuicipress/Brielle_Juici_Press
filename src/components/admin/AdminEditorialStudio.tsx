'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  ARTICLE_STATUS_LABELS,
  CONTENT_CATEGORIES,
  CONTENT_CATEGORY_MAP,
  INITIAL_ARTICLE_BLUEPRINTS,
  normalizeEditorialSlug,
  type ContentCategoryId,
  type EditorialArticleBlueprint,
  type EditorialArticleRecord,
  type EditorialLinkRef,
  type EditorialSourceRef,
  type SearchIntent,
} from '@/lib/seo/content-strategy';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminTableSkeletonRows,
} from '@/components/analytics/AdminChartPrimitives';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FilePlus2,
  Globe,
  Send,
} from 'lucide-react';

interface AdminEditorialStudioProps {
  searchQuery?: string;
}

function serializeLinks(links: EditorialLinkRef[]): string {
  return links.map((item) => `${item.label} | ${item.path}`).join('\n');
}

function parseLinks(raw: string): EditorialLinkRef[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [labelPart, pathPart] = line.split('|').map((s) => s.trim());
      return {
        label: labelPart || 'Learn more',
        path: pathPart?.startsWith('/') ? pathPart : '/menu',
      };
    });
}

function serializeSources(sources: EditorialSourceRef[]): string {
  return sources.map((item) => `${item.label} | ${item.url}`).join('\n');
}

function parseSources(raw: string): EditorialSourceRef[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [labelPart, urlPart] = line.split('|').map((s) => s.trim());
      return {
        label: labelPart || urlPart || 'Reference',
        url: urlPart || '',
      };
    })
    .filter((entry) => /^https?:\/\//i.test(entry.url));
}

export function AdminEditorialStudio({ searchQuery = '' }: AdminEditorialStudioProps) {
  const [articles, setArticles] = React.useState<EditorialArticleRecord[]>([]);
  const [schemaReady, setSchemaReady] = React.useState(true);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [blueprintCategory, setBlueprintCategory] = React.useState<'all' | ContentCategoryId>('all');

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingArticle, setEditingArticle] = React.useState<EditorialArticleRecord | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [workflowBusyId, setWorkflowBusyId] = React.useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<EditorialArticleRecord | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  const [form, setForm] = React.useState({
    title: '',
    seoTitle: '',
    metaDescription: '',
    slug: '',
    category: 'brand' as ContentCategoryId,
    excerpt: '',
    contentMarkdown: '',
    featuredImageUrl: '',
    featuredImageAlt: '',
    authorName: 'BRIELLE JUICI PRESS Editorial',
    publisherName: 'BRIELLE JUICI PRESS',
    canonicalUrl: '',
    targetKeyword: '',
    searchIntent: 'informational' as SearchIntent,
    relatedProductSlugs: '',
    internalLinksText: 'Browse Menu | /menu\nContact Support | /contact',
    sourcesText: '',
  });

  const loadArticles = React.useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const response = await fetch('/api/editorial?operational=true', { cache: 'no-store' });
      const data = (await response.json().catch(() => ({}))) as {
        articles?: EditorialArticleRecord[];
        schemaReady?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error ?? 'Unable to load editorial articles');
      }
      setArticles(Array.isArray(data.articles) ? data.articles : []);
      setSchemaReady(data.schemaReady !== false);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load editorial articles');
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    queueMicrotask(() => {
      void loadArticles();
    });
  }, [loadArticles]);

  const openBlankDraft = () => {
    setEditingArticle(null);
    setFormError(null);
    setForm({
      title: '',
      seoTitle: '',
      metaDescription: '',
      slug: '',
      category: 'brand',
      excerpt: '',
      contentMarkdown: '## Overview\n\nWrite grounded customer-focused editorial copy here.',
      featuredImageUrl: '',
      featuredImageAlt: '',
      authorName: 'BRIELLE JUICI PRESS Editorial',
      publisherName: 'BRIELLE JUICI PRESS',
      canonicalUrl: '',
      targetKeyword: '',
      searchIntent: 'informational',
      relatedProductSlugs: '',
      internalLinksText: 'Browse Menu | /menu\nContact & FAQs | /contact#faq',
      sourcesText: '',
    });
    setModalOpen(true);
  };

  const openBlueprintDraft = (bp: EditorialArticleBlueprint) => {
    setEditingArticle(null);
    setFormError(null);
    setForm({
      title: bp.title,
      seoTitle: bp.seoTitle,
      metaDescription: bp.metaDescription,
      slug: bp.slug,
      category: bp.category,
      excerpt: bp.metaDescription,
      contentMarkdown: bp.draftOutlineMarkdown,
      featuredImageUrl: '',
      featuredImageAlt: `${bp.title} — BRIELLE JUICI PRESS`,
      authorName: 'BRIELLE JUICI PRESS Editorial',
      publisherName: 'BRIELLE JUICI PRESS',
      canonicalUrl: `/journal/${bp.slug}`,
      targetKeyword: bp.targetKeyword,
      searchIntent: bp.searchIntent,
      relatedProductSlugs: bp.relatedProductSlugs.join(', '),
      internalLinksText: serializeLinks(bp.internalLinks),
      sourcesText: '',
    });
    setModalOpen(true);
  };

  const openEditModal = (article: EditorialArticleRecord) => {
    setEditingArticle(article);
    setFormError(null);
    setForm({
      title: article.title,
      seoTitle: article.seoTitle,
      metaDescription: article.metaDescription,
      slug: article.slug,
      category: article.category,
      excerpt: article.excerpt,
      contentMarkdown: article.contentMarkdown,
      featuredImageUrl: article.featuredImageUrl ?? '',
      featuredImageAlt: article.featuredImageAlt,
      authorName: article.authorName,
      publisherName: article.publisherName,
      canonicalUrl: article.canonicalUrl ?? '',
      targetKeyword: article.targetKeyword,
      searchIntent: article.searchIntent,
      relatedProductSlugs: article.relatedProductSlugs.join(', '),
      internalLinksText: serializeLinks(article.internalLinks),
      sourcesText: serializeSources(article.sources),
    });
    setModalOpen(true);
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setActionMessage(null);

    const payload = {
      title: form.title.trim(),
      seoTitle: form.seoTitle.trim(),
      metaDescription: form.metaDescription.trim(),
      slug: normalizeEditorialSlug(form.slug || form.title),
      category: form.category,
      excerpt: form.excerpt.trim(),
      contentMarkdown: form.contentMarkdown.trim(),
      featuredImageUrl: form.featuredImageUrl.trim() || null,
      featuredImageAlt: form.featuredImageAlt.trim(),
      authorName: form.authorName.trim(),
      publisherName: form.publisherName.trim(),
      canonicalUrl: form.canonicalUrl.trim() || null,
      targetKeyword: form.targetKeyword.trim(),
      searchIntent: form.searchIntent,
      relatedProductSlugs: form.relatedProductSlugs
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
      internalLinks: parseLinks(form.internalLinksText),
      sources: parseSources(form.sourcesText),
      ...(editingArticle ? { action: 'update' as const } : { initialStatus: 'draft' as const }),
    };

    setSaving(true);
    try {
      const response = await fetch(
        editingArticle ? `/api/editorial/${encodeURIComponent(editingArticle.id)}` : '/api/editorial',
        {
          method: editingArticle ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? 'Failed to save editorial article');
      }
      setModalOpen(false);
      setActionMessage(
        editingArticle
          ? 'Article updated.'
          : 'Draft saved in Draft status. Submit for review and approve before publishing.'
      );
      await loadArticles();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save editorial article');
    } finally {
      setSaving(false);
    }
  };

  const runWorkflowAction = async (
    article: EditorialArticleRecord,
    action: 'submit_review' | 'approve' | 'publish' | 'unpublish' | 'archive' | 'restore_draft'
  ) => {
    setWorkflowBusyId(article.id);
    setActionMessage(null);
    setLoadError(null);
    try {
      const response = await fetch(`/api/editorial/${encodeURIComponent(article.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(body.error ?? 'Workflow transition failed');
      }
      setActionMessage(`Updated "${article.title}" workflow state cleanly.`);
      await loadArticles();
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Workflow transition failed');
    } finally {
      setWorkflowBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setWorkflowBusyId(deleteTarget.id);
    try {
      const response = await fetch(`/api/editorial/${encodeURIComponent(deleteTarget.id)}`, {
        method: 'DELETE',
      });
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Delete failed');
      setDeleteTarget(null);
      setActionMessage('Editorial entry deleted.');
      await loadArticles();
    } catch (err) {
      setDeleteTarget(null);
      setLoadError(err instanceof Error ? err.message : 'Unable to delete entry');
    } finally {
      setWorkflowBusyId(null);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visibleArticles = articles.filter(
    (a) =>
      !q ||
      `${a.title} ${a.slug} ${a.targetKeyword} ${a.category} ${a.status}`.toLowerCase().includes(q)
  );
  const existingSlugs = new Set(articles.map((a) => a.slug));
  const visibleBlueprints = INITIAL_ARTICLE_BLUEPRINTS.filter((bp) => {
    const matchesCategory = blueprintCategory === 'all' || bp.category === blueprintCategory;
    const matchesQuery =
      !q ||
      `${bp.title} ${bp.targetKeyword} ${bp.slug} ${bp.category}`.toLowerCase().includes(q);
    return matchesCategory && matchesQuery;
  });

  const draftCount = articles.filter((a) => a.status === 'draft' || a.status === 'in_review').length;
  const approvedCount = articles.filter((a) => a.status === 'approved').length;
  const publishedCount = articles.filter((a) => a.status === 'published').length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="lift-sm rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-1.5">
          <span className="text-xs text-neutral-400">Drafts &amp; In Review</span>
          <p className="text-2xl font-black text-white">{isLoading ? '—' : draftCount}</p>
          <p className="text-[10px] text-neutral-500">Not visible publicly until approved &amp; published</p>
        </div>
        <div className="lift-sm rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-1.5">
          <span className="text-xs text-neutral-400">Approved Queue</span>
          <p className="text-2xl font-black text-white">{isLoading ? '—' : approvedCount}</p>
          <p className="text-[10px] text-neutral-500">Cleared for manual publish</p>
        </div>
        <div className="lift-sm rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-1.5">
          <span className="text-xs text-neutral-400">Published Guides</span>
          <p className="text-2xl font-black text-lime-400">{isLoading ? '—' : publishedCount}</p>
          <p className="text-[10px] text-neutral-500">Live on /journal &amp; sitemap.xml</p>
        </div>
        <div className="lift-sm rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 space-y-1.5">
          <span className="text-xs text-neutral-400">Vetted Blueprints</span>
          <p className="text-2xl font-black text-white">{INITIAL_ARTICLE_BLUEPRINTS.length}</p>
          <p className="text-[10px] text-neutral-500">Ready to turn into drafts on demand</p>
        </div>
      </div>

      {!schemaReady && (
        <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-xs text-amber-200">
          Database table <code className="font-mono">public.editorial_articles</code> is not yet applied
          on the connected Supabase instance. Run migration{' '}
          <code className="font-mono">supabase/migrations/0027_editorial_articles.sql</code> before
          creating or publishing editorial articles.
        </div>
      )}

      {actionMessage && (
        <div className="rounded-xl border border-lime-400/30 bg-lime-400/10 px-4 py-2.5 text-xs text-lime-300">
          {actionMessage}
        </div>
      )}

      {loadError && <AdminErrorBanner message={loadError} onRetry={() => void loadArticles()} />}

      {/* Editorial Queue Table */}
      <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 overflow-hidden">
        <div className="p-4 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">Editorial Publishing Queue</h2>
            <p className="text-xs text-neutral-400">
              Workflow: Draft &rarr; In Review &rarr; Approved &rarr; Published. Unapproved drafts remain private.
            </p>
          </div>
          <Button type="button" variant="lime" size="sm" onClick={openBlankDraft}>
            <FilePlus2 className="w-4 h-4 mr-1.5" />
            <span>New Draft</span>
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/[0.02] border-b border-white/8 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              <tr>
                <th className="py-3 px-4">Article Title &amp; Slug</th>
                <th className="py-3 px-4 whitespace-nowrap">Category</th>
                <th className="py-3 px-4 whitespace-nowrap">Target Keyword</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Workflow Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {isLoading && <AdminTableSkeletonRows rows={4} cols={5} />}
              {!isLoading && visibleArticles.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-neutral-400">
                    No editorial articles created yet. Pick any topic blueprint below to start a reviewed draft.
                  </td>
                </tr>
              )}
              {visibleArticles.map((article) => {
                const busy = workflowBusyId === article.id;
                return (
                  <tr key={article.id} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 max-w-md">
                      <p className="font-bold text-white truncate">{article.title}</p>
                      <p className="text-[11px] text-neutral-500 font-mono truncate">
                        /journal/{article.slug}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-neutral-300">
                      {CONTENT_CATEGORY_MAP[article.category]?.shortLabel ?? article.category}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-neutral-300">
                      {article.targetKeyword || '—'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          article.status === 'published'
                            ? 'bg-lime-400/15 text-lime-300 border border-lime-400/30'
                            : article.status === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : article.status === 'in_review'
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : 'bg-white/10 text-neutral-300'
                        }`}
                      >
                        {ARTICLE_STATUS_LABELS[article.status]}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openEditModal(article)}
                          className="cta-base px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-neutral-300 hover:text-white"
                        >
                          Edit
                        </button>
                        {article.status === 'draft' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runWorkflowAction(article, 'submit_review')}
                            className="cta-base inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                          >
                            <Send className="w-3 h-3" />
                            <span>Review</span>
                          </button>
                        )}
                        {article.status === 'in_review' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runWorkflowAction(article, 'approve')}
                            className="cta-base inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                        )}
                        {article.status === 'approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void runWorkflowAction(article, 'publish')}
                            className="cta-base inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-lime-500/20 text-lime-200 hover:bg-lime-500/30"
                          >
                            <Globe className="w-3 h-3" />
                            <span>Publish</span>
                          </button>
                        )}
                        {article.status === 'published' && (
                          <>
                            <Link
                              href={`/journal/${article.slug}`}
                              target="_blank"
                              className="cta-base inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/5 text-neutral-200 hover:bg-white/10"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View</span>
                            </Link>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runWorkflowAction(article, 'unpublish')}
                              className="cta-base px-2.5 py-1.5 rounded bg-white/5 text-neutral-300 hover:bg-white/10"
                            >
                              Unpublish
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setDeleteTarget(article)}
                          className="cta-base px-2.5 py-1.5 rounded bg-red-500/10 text-red-300 hover:bg-red-500/20"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 20 Topic Blueprints */}
      <div className="rounded-2xl bg-[#0b0b0b] border border-white/8 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-lime-400 shrink-0" />
            <div>
              <h2 className="text-sm font-bold text-white">20 Planned SEO Article Blueprints</h2>
              <p className="text-xs text-neutral-400">
                Pre-mapped keyword, intent, and internal links. Clicking creates an editable Draft only.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBlueprintCategory('all')}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                blueprintCategory === 'all'
                  ? 'bg-white text-black'
                  : 'bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              All (20)
            </button>
            {CONTENT_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setBlueprintCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  blueprintCategory === cat.id
                    ? 'bg-white text-black'
                    : 'bg-white/5 text-neutral-300 hover:bg-white/10'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {visibleBlueprints.map((bp) => {
            const drafted = existingSlugs.has(bp.slug);
            return (
              <div
                key={bp.id}
                className="flex flex-col justify-between rounded-xl border border-white/8 bg-white/[0.02] p-4 space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-lime-400">
                      #{bp.id} · {CONTENT_CATEGORY_MAP[bp.category].shortLabel}
                    </span>
                    <span className="rounded bg-white/5 px-2 py-0.5 uppercase text-neutral-400">
                      {bp.searchIntent}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-white leading-snug">{bp.title}</p>
                  <p className="text-[11px] text-neutral-400">
                    Keyword: <span className="text-neutral-200">{bp.targetKeyword}</span>
                  </p>
                </div>
                <div className="flex items-center justify-between border-t border-white/5 pt-2.5 text-[11px]">
                  <span className="font-mono text-neutral-500 truncate max-w-[60%]">/{bp.slug}</span>
                  <button
                    type="button"
                    disabled={drafted || !schemaReady}
                    onClick={() => openBlueprintDraft(bp)}
                    className="cta-base px-2.5 py-1 rounded bg-white/10 text-white hover:bg-white/20 disabled:opacity-40"
                  >
                    {drafted ? 'In Queue' : 'Create Draft'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Article Editor Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingArticle ? `Edit Article (${ARTICLE_STATUS_LABELS[editingArticle.status]})` : 'Create Editorial Draft'}
            </DialogTitle>
            <DialogDescription>
              Drafts require explicit In Review &rarr; Approved verification before live publication.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveDraft} className="space-y-3 text-xs">
            <div className="space-y-1">
              <Label htmlFor="artTitle">Article Headline (H1)</Label>
              <Input
                id="artTitle"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="artSeoTitle">SEO Title</Label>
                <Input
                  id="artSeoTitle"
                  value={form.seoTitle}
                  onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="artSlug">URL Slug</Label>
                <Input
                  id="artSlug"
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value })}
                  placeholder="auto-generated-from-title"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="artMetaDesc">
                Meta Description ({form.metaDescription.trim().length} chars)
              </Label>
              <textarea
                id="artMetaDesc"
                rows={2}
                value={form.metaDescription}
                onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                required
                className="w-full rounded-lg border border-white/15 bg-[#0b0b0b] p-2.5 text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="artCat">Category</Label>
                <select
                  id="artCat"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as ContentCategoryId })}
                  className="w-full h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs text-white"
                >
                  {CONTENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortLabel}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="artIntent">Search Intent</Label>
                <select
                  id="artIntent"
                  value={form.searchIntent}
                  onChange={(e) => setForm({ ...form, searchIntent: e.target.value as SearchIntent })}
                  className="w-full h-10 rounded-lg border border-white/15 bg-[#0b0b0b] px-3 text-xs text-white"
                >
                  <option value="informational">Informational</option>
                  <option value="commercial">Commercial</option>
                  <option value="transactional">Transactional</option>
                  <option value="navigational">Navigational</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="artKeyword">Primary Keyword</Label>
                <Input
                  id="artKeyword"
                  value={form.targetKeyword}
                  onChange={(e) => setForm({ ...form, targetKeyword: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="artImg">Featured Image URL (/products/... or https://)</Label>
                <Input
                  id="artImg"
                  value={form.featuredImageUrl}
                  onChange={(e) => setForm({ ...form, featuredImageUrl: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="artAlt">Descriptive Image Alt Text</Label>
                <Input
                  id="artAlt"
                  value={form.featuredImageAlt}
                  onChange={(e) => setForm({ ...form, featuredImageAlt: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="artProducts">Related Product Slugs (comma separated)</Label>
                <Input
                  id="artProducts"
                  value={form.relatedProductSlugs}
                  onChange={(e) => setForm({ ...form, relatedProductSlugs: e.target.value })}
                  placeholder="the-royal-box, the-golden-box"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="artCanonical">Canonical URL Override (optional)</Label>
                <Input
                  id="artCanonical"
                  value={form.canonicalUrl}
                  onChange={(e) => setForm({ ...form, canonicalUrl: e.target.value })}
                  placeholder="/journal/article-slug"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="artBody">Article Markdown Body (use ## Headings and - Bullets)</Label>
              <textarea
                id="artBody"
                rows={7}
                value={form.contentMarkdown}
                onChange={(e) => setForm({ ...form, contentMarkdown: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#0b0b0b] p-2.5 font-mono text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="artLinks">Internal Links (Label | /path per line)</Label>
                <textarea
                  id="artLinks"
                  rows={3}
                  value={form.internalLinksText}
                  onChange={(e) => setForm({ ...form, internalLinksText: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#0b0b0b] p-2.5 font-mono text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="artSources">External Citations (Source Label | https://url)</Label>
                <textarea
                  id="artSources"
                  rows={3}
                  value={form.sourcesText}
                  onChange={(e) => setForm({ ...form, sourcesText: e.target.value })}
                  placeholder="Codex Juice Standard | https://..."
                  className="w-full rounded-lg border border-white/15 bg-[#0b0b0b] p-2.5 font-mono text-xs text-white"
                />
              </div>
            </div>

            {formError && <p className="text-red-300 text-xs">{formError}</p>}

            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={saving}>
                {saving ? 'Saving...' : editingArticle ? 'Save Changes' : 'Save Draft'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Delete "${deleteTarget.title}"?` : 'Delete article?'}
        description="This permanently removes the editorial article record."
        confirmLabel="Delete Article"
        busy={Boolean(deleteTarget && workflowBusyId === deleteTarget.id)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
