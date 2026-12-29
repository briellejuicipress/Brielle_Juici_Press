'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Copy,
  Eye,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EVENT_THEME_STARTERS } from '@/lib/experience/theme-priority';
import {
  EXPERIENCE_SECTION_TYPES,
  type ExperienceSectionType,
  type ExperienceTemplateBlueprintItem,
  type ExperienceTemplateCategory,
  type ExperienceTemplateRecord,
} from '@/lib/experience/types';

export interface TemplateLibrarySectionProps {
  templates: ExperienceTemplateRecord[];
  onRefresh: () => Promise<void>;
  onError: (msg: string | null) => void;
  onNotice: (msg: string | null) => void;
}

export const TEMPLATE_CATEGORY_META: ReadonlyArray<{
  value: ExperienceTemplateCategory;
  label: string;
}> = [
  { value: 'hero', label: 'Homepage Hero Sections' },
  { value: 'landing', label: 'Landing Pages' },
  { value: 'homepage', label: 'Homepage Layouts' },
  { value: 'banner', label: 'Promotional Banners' },
  { value: 'product_showcase', label: 'Product Showcases' },
  { value: 'campaign', label: 'Campaign Pages' },
  { value: 'featured_collections', label: 'Featured Collections' },
  { value: 'announcements', label: 'Announcements' },
  { value: 'social', label: 'Social Media Creatives' },
  { value: 'seasonal', label: 'Seasonal Experiences' },
  { value: 'product_card', label: 'Product Cards' },
  { value: 'promo', label: 'Promotional Offers' },
];

const DEFAULT_BLUEPRINT_STACK: ExperienceTemplateBlueprintItem[] = [
  {
    sectionKey: 'hero-spotlight',
    sectionType: 'hero',
    title: 'Hero Bottle Spotlight',
    isVisible: true,
    content: {},
  },
  {
    sectionKey: 'featured-products',
    sectionType: 'featured_products',
    title: 'Featured Cold-Pressed Blends',
    isVisible: true,
    content: {},
  },
  {
    sectionKey: 'closing-cta',
    sectionType: 'closing_cta',
    title: 'Order Fresh Today CTA',
    isVisible: true,
    content: {},
  },
];

function slugifyTemplateName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
}

export function TemplateLibrarySection({
  templates,
  onRefresh,
  onError,
  onNotice,
}: TemplateLibrarySectionProps) {
  const router = useRouter();
  const [search, setSearch] = React.useState('');
  const [catFilter, setCatFilter] = React.useState<'all' | ExperienceTemplateCategory>('all');
  const [showArchived, setShowArchived] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = React.useState(false);
  const [editingTemplate, setEditingTemplate] = React.useState<ExperienceTemplateRecord | null>(null);
  const [tplName, setTplName] = React.useState('');
  const [tplCategory, setTplCategory] = React.useState<ExperienceTemplateCategory>('campaign');
  const [tplDesc, setTplDesc] = React.useState('');
  const [tplThemeSlug, setTplThemeSlug] = React.useState('');
  const [tplBlueprint, setTplBlueprint] = React.useState<ExperienceTemplateBlueprintItem[]>(
    DEFAULT_BLUEPRINT_STACK
  );

  // Preview modal
  const [previewTpl, setPreviewTpl] = React.useState<ExperienceTemplateRecord | null>(null);

  // Use Template modal (Create page / Apply to Landing / Apply to Homepage)
  const [useTpl, setUseTpl] = React.useState<ExperienceTemplateRecord | null>(null);
  const [pageTitle, setPageTitle] = React.useState('');
  const [routePath, setRoutePath] = React.useState('/collections/');
  const [instantiating, setInstantiating] = React.useState(false);

  const visibleByArchive = templates.filter((t) =>
    showArchived ? Boolean(t.isArchived) : !t.isArchived
  );

  const filteredTemplates = visibleByArchive.filter(
    (t) =>
      (catFilter === 'all' || t.category === catFilter) &&
      (!search.trim() ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.slug.toLowerCase().includes(search.toLowerCase()) ||
        t.description.toLowerCase().includes(search.toLowerCase()))
  );

  const archivedCount = templates.filter((t) => Boolean(t.isArchived)).length;

  const openCreateModal = () => {
    setEditingTemplate(null);
    setTplName('');
    setTplCategory('campaign');
    setTplDesc('');
    setTplThemeSlug('');
    setTplBlueprint(DEFAULT_BLUEPRINT_STACK.map((b) => ({ ...b })));
    setEditorOpen(true);
  };

  const openEditModal = (tpl: ExperienceTemplateRecord) => {
    setEditingTemplate(tpl);
    setTplName(tpl.name);
    setTplCategory(tpl.category);
    setTplDesc(tpl.description);
    setTplThemeSlug(tpl.recommendedThemeSlug ?? '');
    setTplBlueprint(
      tpl.sectionsBlueprint.length > 0
        ? tpl.sectionsBlueprint.map((s) => ({ ...s }))
        : DEFAULT_BLUEPRINT_STACK.map((b) => ({ ...b }))
    );
    setEditorOpen(true);
  };

  const handleDuplicate = async (tpl: ExperienceTemplateRecord) => {
    setBusyId(tpl.id);
    onError(null);
    try {
      const suffix = Date.now().toString().slice(-4);
      const copyName = `${tpl.name} Copy`;
      const slug = `${slugifyTemplateName(tpl.slug || tpl.name)}-${suffix}`;
      const res = await fetch('/api/admin/experience/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug,
          name: copyName,
          category: tpl.category,
          description: tpl.description,
          thumbnailUrl: tpl.thumbnailUrl,
          recommendedThemeSlug: tpl.recommendedThemeSlug,
          sectionsBlueprint: tpl.sectionsBlueprint,
          duplicateFromId: tpl.id,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(body.error ?? 'Failed to duplicate template.');
        return;
      }
      onNotice(`Duplicated template "${copyName}".`);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEditor = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!tplName.trim() || tplBlueprint.length === 0) {
      onError('Template name and at least one blueprint section are required.');
      return;
    }
    setBusyId(editingTemplate?.id ?? 'create');
    onError(null);

    try {
      const cleanBlueprint = tplBlueprint.map((s, idx) => ({
        sectionKey:
          slugifyTemplateName(s.sectionKey || s.title || `section-${idx + 1}`) ||
          `section-${idx + 1}`,
        sectionType: s.sectionType,
        title: s.title.trim() || `Section ${idx + 1}`,
        isVisible: s.isVisible,
        content: s.content ?? {},
        motionConfig: s.motionConfig ?? {},
      }));

      if (editingTemplate) {
        const res = await fetch(`/api/admin/experience/templates/${editingTemplate.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: tplName.trim(),
            category: tplCategory,
            description: tplDesc.trim(),
            recommendedThemeSlug: tplThemeSlug.trim() || null,
            sectionsBlueprint: cleanBlueprint,
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          onError(body.error ?? 'Failed to save template updates.');
          return;
        }
        onNotice(`Saved changes to template "${tplName.trim()}".`);
      } else {
        const suffix = Date.now().toString().slice(-4);
        const res = await fetch('/api/admin/experience/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            slug: `${slugifyTemplateName(tplName) || 'blueprint'}-${suffix}`,
            name: tplName.trim(),
            category: tplCategory,
            description: tplDesc.trim(),
            recommendedThemeSlug: tplThemeSlug.trim() || null,
            sectionsBlueprint: cleanBlueprint,
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          onError(body.error ?? 'Failed to create custom template.');
          return;
        }
        onNotice(`Saved custom template "${tplName.trim()}".`);
      }

      setEditorOpen(false);
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleArchive = async (tpl: ExperienceTemplateRecord, nextArchived: boolean) => {
    setBusyId(tpl.id);
    onError(null);
    try {
      const res = await fetch(`/api/admin/experience/templates/${tpl.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isArchived: nextArchived }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(body.error ?? 'Failed to update archive status.');
        return;
      }
      onNotice(
        nextArchived
          ? `Archived template "${tpl.name}".`
          : `Restored template "${tpl.name}" to active library.`
      );
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleInstantiateNewPage = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!useTpl) return;
    setInstantiating(true);
    onError(null);
    try {
      const slug =
        slugifyTemplateName(pageTitle) || `page-${Date.now().toString().slice(-4)}`;
      const res = await fetch('/api/admin/experience/pages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: pageTitle.trim(),
          slug,
          routePath: routePath.trim(),
          pageType: 'custom',
          templateId: useTpl.id,
          summary: useTpl.description,
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        onError(body.error ?? 'Failed to create page from template.');
        return;
      }
      setUseTpl(null);
      router.push('/admin/experience/pages');
    } finally {
      setInstantiating(false);
    }
  };

  const addBlueprintBlock = () => {
    const idx = tplBlueprint.length + 1;
    setTplBlueprint((prev) => [
      ...prev,
      {
        sectionKey: `section-${idx}`,
        sectionType: 'rich_content',
        title: `Custom Block ${idx}`,
        isVisible: true,
        content: {},
      },
    ]);
  };

  const moveBlueprintBlock = (idx: number, direction: -1 | 1) => {
    setTplBlueprint((prev) => {
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header / Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#84cc16]/25 bg-[#08100b] p-4">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#a3e635]">
            <Layers className="h-3.5 w-3.5" />
            Reusable Design System Blueprints
          </p>
          <p className="text-xs text-neutral-300">
            Browse, preview, duplicate, edit, or save reusable BRIELLE layouts connected to Landing Page Studio, Homepage Studio, and Page Manager.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowArchived((v) => !v)}
            className="border-white/15 bg-white/5 text-xs text-neutral-200"
          >
            <Archive className="mr-1.5 h-3.5 w-3.5" />
            {showArchived ? 'View Active Templates' : `Archived (${archivedCount})`}
          </Button>
          <Button type="button" variant="lime" size="sm" onClick={openCreateModal}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Create Custom Template
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-neutral-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search templates by name or purpose..."
              className="border-white/15 bg-[#0b0b0d] pl-8 text-xs text-white"
            />
          </div>
          <span className="text-[11px] text-neutral-500">
            Showing {filteredTemplates.length} {showArchived ? 'archived' : 'active'} blueprint(s)
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCatFilter('all')}
            className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
              catFilter === 'all'
                ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:border-white/20'
            }`}
          >
            All Categories ({visibleByArchive.length})
          </button>
          {TEMPLATE_CATEGORY_META.map((opt) => {
            const count = visibleByArchive.filter((t) => t.category === opt.value).length;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCatFilter(opt.value)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  catFilter === opt.value
                    ? 'border-[#84cc16]/60 bg-[#84cc16]/15 text-[#d9f99d]'
                    : 'border-white/10 bg-[#0b0b0d] text-neutral-400 hover:border-white/20'
                }`}
              >
                {opt.label}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Template Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 bg-[#0b0b0d] p-10 text-center text-xs text-neutral-400">
          {showArchived
            ? 'No archived templates found.'
            : 'No templates match this filter. Try another category or create a custom template.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredTemplates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border border-[#84cc16]/35 bg-[#84cc16]/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#d9f99d]">
                    {tpl.category.replace(/_/g, ' ')}
                  </span>
                  <div className="flex items-center gap-2 text-[10px] text-neutral-400">
                    {tpl.isSystem && (
                      <span className="inline-flex items-center gap-1 text-[#a3e635]">
                        <Sparkles className="h-3 w-3" />
                        System
                      </span>
                    )}
                    <span>{tpl.sectionsBlueprint.length} block(s)</span>
                  </div>
                </div>

                <div>
                  <h3 className="font-serif text-base font-bold text-white">{tpl.name}</h3>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-neutral-400">
                    {tpl.description || 'Reusable BRIELLE design blueprint.'}
                  </p>
                </div>

                {tpl.recommendedThemeSlug && (
                  <p className="text-[10px] text-neutral-500">
                    Recommended theme:{' '}
                    <span className="font-mono text-neutral-300">{tpl.recommendedThemeSlug}</span>
                  </p>
                )}

                <div className="flex flex-wrap gap-1 pt-1">
                  {tpl.sectionsBlueprint.slice(0, 4).map((sec) => (
                    <span
                      key={sec.sectionKey}
                      className="rounded border border-white/10 bg-[#050508] px-1.5 py-0.5 text-[9px] text-neutral-300"
                    >
                      {sec.title}
                    </span>
                  ))}
                  {tpl.sectionsBlueprint.length > 4 && (
                    <span className="text-[9px] text-neutral-500">
                      +{tpl.sectionsBlueprint.length - 4} more
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex flex-wrap gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewTpl(tpl)}
                    className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                  >
                    <Eye className="mr-1 h-3 w-3" />
                    Preview
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => void handleDuplicate(tpl)}
                    className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                  >
                    <Copy className="mr-1 h-3 w-3" />
                    Duplicate
                  </Button>
                  {!tpl.isSystem && !tpl.isArchived && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId !== null}
                      onClick={() => openEditModal(tpl)}
                      className="h-7 border-white/15 bg-white/5 px-2.5 text-[11px] text-white"
                    >
                      <Pencil className="mr-1 h-3 w-3" />
                      Edit
                    </Button>
                  )}
                  {!tpl.isSystem && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId !== null}
                      onClick={() => void handleToggleArchive(tpl, !tpl.isArchived)}
                      className={`h-7 px-2.5 text-[11px] ${
                        tpl.isArchived
                          ? 'border-[#84cc16]/35 bg-[#84cc16]/10 text-[#d9f99d]'
                          : 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                      }`}
                    >
                      {tpl.isArchived ? (
                        <>
                          <RotateCcw className="mr-1 h-3 w-3" />
                          Restore
                        </>
                      ) : (
                        <>
                          <Archive className="mr-1 h-3 w-3" />
                          Archive
                        </>
                      )}
                    </Button>
                  )}
                </div>

                {!tpl.isArchived && (
                  <Button
                    type="button"
                    size="sm"
                    variant="lime"
                    onClick={() => {
                      setUseTpl(tpl);
                      setPageTitle(`${tpl.name} Draft`);
                      setRoutePath(`/collections/${slugifyTemplateName(tpl.slug || tpl.name)}`);
                    }}
                    className="h-8 w-full text-[11px]"
                  >
                    <span>Use Template in Studio</span>
                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      <Dialog
        open={Boolean(previewTpl)}
        onOpenChange={(open) => {
          if (!open) setPreviewTpl(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto border-white/15 bg-[#101014] text-white sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-lg font-bold text-white">
              {previewTpl?.name}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              {previewTpl?.description || 'Reusable BRIELLE blueprint structure.'}
            </DialogDescription>
          </DialogHeader>
          {previewTpl && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="rounded-full border border-[#84cc16]/35 bg-[#84cc16]/10 px-2.5 py-0.5 font-semibold text-[#d9f99d]">
                  Category: {previewTpl.category.replace(/_/g, ' ')}
                </span>
                {previewTpl.recommendedThemeSlug && (
                  <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-neutral-300">
                    Theme Pair: {previewTpl.recommendedThemeSlug}
                  </span>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Visual Section Stack ({previewTpl.sectionsBlueprint.length} blocks)
                </p>
                {previewTpl.sectionsBlueprint.map((sec, i) => (
                  <div
                    key={`${sec.sectionKey}-${i}`}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0b0e0c] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-white">
                        {i + 1}. {sec.title}
                      </p>
                      <p className="text-[10px] font-mono text-neutral-500">
                        type: {sec.sectionType} · key: {sec.sectionKey}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] ${
                        sec.isVisible
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-white/5 text-neutral-500'
                      }`}
                    >
                      {sec.isVisible ? 'Visible' : 'Hidden'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const tpl = previewTpl;
                    setPreviewTpl(null);
                    void handleDuplicate(tpl);
                  }}
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Duplicate to Customize
                </Button>
                {!previewTpl.isArchived && (
                  <Button
                    type="button"
                    variant="lime"
                    onClick={() => {
                      const tpl = previewTpl;
                      setPreviewTpl(null);
                      setUseTpl(tpl);
                      setPageTitle(`${tpl.name} Draft`);
                      setRoutePath(`/collections/${slugifyTemplateName(tpl.slug || tpl.name)}`);
                    }}
                  >
                    Use This Template
                    <ArrowUpRight className="ml-1.5 h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Template Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-h-[88vh] overflow-y-auto border-white/15 bg-[#101014] text-white sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              {editingTemplate ? `Edit Template: ${editingTemplate.name}` : 'Create Custom Reusable Template'}
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Define reusable section blocks and theme pairing using approved BRIELLE design system sections.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEditor} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Template Name</Label>
                <Input
                  required
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="Festive Cleanse Duo Showcase"
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Template Category</Label>
                <select
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value as ExperienceTemplateCategory)}
                  className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                >
                  {TEMPLATE_CATEGORY_META.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Recommended Theme Slug (Optional)</Label>
                <select
                  value={tplThemeSlug}
                  onChange={(e) => setTplThemeSlug(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                >
                  <option value="">BRIELLE Flagship Default (brielle-obsidian-emerald)</option>
                  {EVENT_THEME_STARTERS.map((s) => (
                    <option key={s.id} value={s.seasonTag}>
                      {s.name} ({s.seasonTag})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Purpose Summary</Label>
                <Textarea
                  rows={2}
                  value={tplDesc}
                  onChange={(e) => setTplDesc(e.target.value)}
                  placeholder="Describe when editors should choose this layout..."
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
            </div>

            {/* Section Stack Builder */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-[#060608] p-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold text-[#a3e635]">
                  Blueprint Sections ({tplBlueprint.length})
                </Label>
                <Button type="button" size="sm" variant="outline" onClick={addBlueprintBlock} className="h-7 text-[11px]">
                  <Plus className="mr-1 h-3 w-3" />
                  Add Section Block
                </Button>
              </div>

              <div className="space-y-2">
                {tplBlueprint.map((sec, idx) => (
                  <div
                    key={`${idx}-${sec.sectionKey}`}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-[#0c0e0d] p-2.5 sm:grid-cols-12 sm:items-center"
                  >
                    <Input
                      value={sec.title}
                      onChange={(e) =>
                        setTplBlueprint((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                        )
                      }
                      placeholder="Section title"
                      className="h-8 border-white/15 bg-[#050508] text-xs text-white sm:col-span-5"
                    />
                    <select
                      value={sec.sectionType}
                      onChange={(e) =>
                        setTplBlueprint((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, sectionType: e.target.value as ExperienceSectionType }
                              : item
                          )
                        )
                      }
                      className="flex h-8 w-full rounded-md border border-white/15 bg-[#050508] px-2 text-xs text-white sm:col-span-4"
                    >
                      {EXPERIENCE_SECTION_TYPES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-end gap-1 sm:col-span-3">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => moveBlueprintBlock(idx, -1)}
                        className="h-7 w-7 p-0 text-neutral-400"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={idx === tplBlueprint.length - 1}
                        onClick={() => moveBlueprintBlock(idx, 1)}
                        className="h-7 w-7 p-0 text-neutral-400"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={tplBlueprint.length <= 1}
                        onClick={() =>
                          setTplBlueprint((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="h-7 w-7 p-0 text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="lime" disabled={busyId !== null}>
                {busyId !== null && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                {editingTemplate ? 'Save Template Changes' : 'Save New Template'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Instantiate / Connect Template Modal */}
      <Dialog
        open={Boolean(useTpl)}
        onOpenChange={(open) => {
          if (!open) setUseTpl(null);
        }}
      >
        <DialogContent className="border-white/15 bg-[#101014] text-white sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-white">
              Apply &ldquo;{useTpl?.name}&rdquo; to Experience Studio
            </DialogTitle>
            <DialogDescription className="text-xs text-neutral-400">
              Load this blueprint into Landing Page Studio or Homepage Studio, or launch a brand-new draft page in Page Manager.
            </DialogDescription>
          </DialogHeader>

          {useTpl && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link
                  href={`/admin/experience/landing?templateId=${useTpl.id}`}
                  className="flex items-center justify-between rounded-xl border border-white/15 bg-[#060907] px-3 py-2.5 text-xs font-semibold text-white transition hover:border-[#84cc16]/60"
                >
                  <span>Apply in Landing Page Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#a3e635]" />
                </Link>
                <Link
                  href={`/admin/experience/homepage?templateId=${useTpl.id}`}
                  className="flex items-center justify-between rounded-xl border border-white/15 bg-[#060907] px-3 py-2.5 text-xs font-semibold text-white transition hover:border-[#84cc16]/60"
                >
                  <span>Apply in Homepage Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#a3e635]" />
                </Link>
              </div>

              <form
                onSubmit={handleInstantiateNewPage}
                className="space-y-3 border-t border-white/10 pt-3"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Or Launch New Draft Page in Page Manager
                </p>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Draft Page Title</Label>
                  <Input
                    required
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Target Route Path</Label>
                  <Input
                    required
                    value={routePath}
                    onChange={(e) => setRoutePath(e.target.value)}
                    className="border-white/15 bg-[#050508] font-mono text-xs text-white"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button type="button" variant="outline" onClick={() => setUseTpl(null)}>
                    Close
                  </Button>
                  <Button type="submit" variant="lime" disabled={instantiating}>
                    {instantiating && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Create Page Draft
                  </Button>
                </div>
              </form>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
