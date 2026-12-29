'use client';

import * as React from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { CatalogProduct } from '@/lib/commerce/types';
import type {
  ExperienceSectionRecord,
  ExperienceSectionStatus,
  ExperienceSectionType,
  LandingLayoutPreset,
} from '@/lib/experience/types';
import { LandingHeroEditor } from './LandingHeroEditor';
import { MediaAssetPickerDialog } from './MediaAssetPickerDialog';
import { SectionMotionControls } from './SectionMotionControls';

interface SectionListEditorProps {
  sections: ExperienceSectionRecord[];
  layoutPreset: LandingLayoutPreset;
  selectedKey: string | null;
  modifiedKeys?: Set<string>;
  onSelectKey: (key: string) => void;
  onSelectLayoutPreset: (preset: LandingLayoutPreset) => void;
  onChange: (nextSections: ExperienceSectionRecord[]) => void;
}

interface SectionTemplateOption {
  templateId: string;
  type: ExperienceSectionType;
  label: string;
  defaultTitle: string;
  defaultContent: Record<string, unknown>;
}

const SECTION_TEMPLATES: ReadonlyArray<SectionTemplateOption> = [
  {
    templateId: 'hero',
    type: 'hero',
    label: 'Homepage Hero Stage',
    defaultTitle: 'Homepage Hero Showcase',
    defaultContent: {
      eyebrow: 'PURE. FRESH. POWERFUL.',
      headingLine1: '100% Cold-Pressed',
      headingHighlight: 'Fresh Juices',
      subtitle:
        'Real Ghanaian fruits pressed daily with zero added sugar, zero added water, and chilled Accra delivery.',
      primaryCtaLabel: 'GET STARTED',
      primaryCtaHref: '/menu',
      primaryMediaUrl: '/images/hero-bottles.png',
      primaryMediaAlt: 'BRIELLE JUICI PRESS cold-pressed bottles',
    },
  },
  {
    templateId: 'announcement_bar',
    type: 'announcement_bar',
    label: 'Customer Announcement',
    defaultTitle: 'Top Announcement Strip',
    defaultContent: {
      eyebrow: 'Accra Cold-Chain Notice',
      heading: 'Same-day chilled delivery on orders placed before 3 PM',
      ctaLabel: 'Order Now',
      ctaHref: '/menu',
    },
  },
  {
    templateId: 'promo_banner',
    type: 'promo_banner',
    label: 'Promotional Banner',
    defaultTitle: 'Promotional Offer Banner',
    defaultContent: {
      eyebrow: 'Limited Release',
      heading: 'Enjoy Free Accra Delivery on Orders Over GH₵ 150',
      subtitle: '100% pure cold-pressed bottles pressed before dawn.',
      ctaLabel: 'Shop Blends',
      ctaHref: '/menu',
    },
  },
  {
    templateId: 'product_collections',
    type: 'product_collections',
    label: 'Product Collections',
    defaultTitle: 'Curated Cold-Pressed Collections',
    defaultContent: {
      eyebrow: 'Shop by Mood',
      heading: 'Explore Signature Collections',
      collections: [
        {
          title: 'Classic Favorites',
          subtitle: 'Pineapple Ginger, Watermelon Bliss & Sweet Citrus',
          href: '/menu?category=Classic',
          badge: 'Daily Staples',
        },
        {
          title: 'Festive Gift Boxes',
          subtitle: '24, 40 & 60 chilled bottles ready for gifting',
          href: '/menu?category=Packages',
          badge: 'Curated Boxes',
        },
        {
          title: 'Detox & Wellness',
          subtitle: 'Activated green botanicals with crisp roots',
          href: '/menu?category=Detox',
          badge: 'Zero Sugar',
        },
      ],
    },
  },
  {
    templateId: 'featured_products',
    type: 'featured_products',
    label: 'Featured Products Grid',
    defaultTitle: 'Featured Creations Grid',
    defaultContent: {
      eyebrow: 'Natural Craft',
      heading: 'Our Most Loved Creations',
      ctaLabel: 'View Full Menu',
      ctaHref: '/menu',
      selectionMode: 'all',
      productSlugs: [],
      maxItems: 4,
    },
  },
  {
    templateId: 'product_highlights',
    type: 'rich_content',
    label: 'Product Highlights',
    defaultTitle: 'Product Highlights Showcase',
    defaultContent: {
      layoutVariant: 'product_highlights',
      eyebrow: 'Bottle Spotlight',
      heading: 'Why Cold-Pressed Tastes Unmistakably Fresh',
      subtitle: 'Real fruit pressed without pasteurization heat, added sugar, or dilution.',
      primaryCtaLabel: 'Compare Blends',
      primaryCtaHref: '/menu',
      primaryMediaUrl: '/images/hero-bottles.png',
      highlights: [
        {
          tag: 'Raw Nutrition',
          title: 'Hydraulic Cold Pressing',
          detail: 'Preserves bright vitamins, aroma, and fresh enzyme integrity.',
        },
        {
          tag: 'Zero Shortcuts',
          title: 'No Added Sugar or Water',
          detail: 'Every bottle contains 100% pure fruit and root extracts only.',
        },
        {
          tag: 'Chilled Fleet',
          title: 'Same-Day Accra Delivery',
          detail: 'Bottled within 24 hours and dispatched chilled from Adjei-Kojo.',
        },
      ],
    },
  },
  {
    templateId: 'brand_intro',
    type: 'rich_content',
    label: 'Brand Introduction',
    defaultTitle: 'BRIELLE Brand Introduction',
    defaultContent: {
      layoutVariant: 'brand_intro',
      eyebrow: 'Our Pressery Story',
      heading: 'Crafted in Accra From Pure Ghanaian Harvests',
      subtitle:
        'BRIELLE JUICI PRESS partners with local farms to press vibrant small-batch bottles every morning with zero preservatives.',
      primaryCtaLabel: 'About BRIELLE',
      primaryCtaHref: '/about',
      secondaryCtaLabel: 'Order Bulk Cases',
      secondaryCtaHref: '/order',
      primaryMediaUrl: '/images/hero-bottles.png',
    },
  },
  {
    templateId: 'brand_values',
    type: 'brand_values',
    label: 'Brand Commitments & Stats',
    defaultTitle: 'Brand Proof & Commitments',
    defaultContent: {
      items: [
        {
          prefix: '',
          value: 100,
          suffix: '%',
          title: 'Raw Cold-Pressed',
          copy: 'Hydraulic extraction preserves all enzymes',
        },
        {
          prefix: '',
          value: 0,
          suffix: '%',
          title: 'Added Sugar or Water',
          copy: 'Pure natural sweetness from Ghanaian farms',
        },
        {
          prefix: '',
          value: 24,
          suffix: 'H',
          title: 'Freshly Pressed',
          copy: 'Bottled daily in chilled small batches',
        },
        {
          prefix: 'GH₵ ',
          value: 150,
          suffix: '',
          title: 'Free Delivery',
          copy: 'Across Greater Accra & surrounding areas',
        },
      ],
    },
  },
  {
    templateId: 'video_showcase',
    type: 'video_showcase',
    label: 'Promotional Video Background',
    defaultTitle: 'Promotional Video Showcase',
    defaultContent: {
      eyebrow: 'Hydraulic Press Craft',
      heading: 'Pressed Daily Without Dilution',
      subtitle: 'Watch real pineapples, soursop, and roots cold-pressed for pure enzyme retention.',
      videoUrl: '',
      posterUrl: '/images/hero-bottles.png',
      primaryCtaLabel: 'Explore the Press',
      primaryCtaHref: '/menu',
    },
  },
  {
    templateId: 'campaign_spotlight',
    type: 'campaign_spotlight',
    label: 'Campaign Section',
    defaultTitle: 'Campaign Spotlight Section',
    defaultContent: {
      eyebrow: 'Brand Campaign',
      heading: 'Elevate Corporate & Celebration Gifting',
      subtitle: 'Custom chilled crates prepared weekly for Greater Accra offices and hosts.',
      primaryMediaUrl: '/images/hero-bottles.png',
      primaryCtaLabel: 'Plan Bulk Order',
      primaryCtaHref: '/order',
    },
  },
  {
    templateId: 'seasonal_spotlight',
    type: 'seasonal_spotlight',
    label: 'Seasonal Content',
    defaultTitle: 'Seasonal Collection Showcase',
    defaultContent: {
      eyebrow: 'Seasonal Harvest',
      heading: 'Holiday Press — Royal, Golden & Festive Boxes',
      subtitle: 'Bottled fresh in small chilled batches for limited seasonal ordering.',
      primaryCtaLabel: 'View Festive Boxes',
      primaryCtaHref: '/menu?category=Packages',
    },
  },
  {
    templateId: 'closing_cta',
    type: 'closing_cta',
    label: 'Featured CTA Section',
    defaultTitle: 'Featured Call-to-Action Band',
    defaultContent: {
      eyebrow: 'Pressed for you, today',
      heading: 'Your daily dose of',
      headingHighlight: 'pure goodness',
      subtitle: 'Delivered chilled to your door across Greater Accra.',
      primaryCtaLabel: 'Start Your Order',
      primaryCtaHref: '/menu',
      secondaryCtaLabel: 'Read Reviews',
      secondaryCtaHref: '/reviews',
    },
  },
  {
    templateId: 'footer',
    type: 'footer',
    label: 'Footer Section',
    defaultTitle: 'Storefront Footer & Legal Links',
    defaultContent: {
      wordmarkPrefix: 'BRIELLE',
      wordmarkSub: 'JUICI PRESS',
      locationText: 'Accra, Ghana. All rights reserved.',
      showNavigation: true,
      showLegalLinks: true,
      showSocialLinks: true,
      legalLinks: [
        { label: 'Privacy Policy', href: '/privacy-policy' },
        { label: 'Terms of Service', href: '/terms-of-service' },
      ],
    },
  },
];

const SECTION_STATUS_BADGE: Record<ExperienceSectionStatus, string> = {
  published: 'border-[#84cc16]/40 bg-[#84cc16]/15 text-[#d9f99d]',
  draft: 'border-white/20 bg-white/10 text-neutral-300',
  preview: 'border-sky-400/35 bg-sky-500/15 text-sky-200',
  scheduled: 'border-amber-400/35 bg-amber-500/15 text-amber-200',
  archived: 'border-neutral-700 bg-neutral-900 text-neutral-400',
};

function asText(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

export function SectionListEditor({
  sections,
  layoutPreset,
  selectedKey,
  modifiedKeys,
  onSelectKey,
  onSelectLayoutPreset,
  onChange,
}: SectionListEditorProps) {
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);
  const [addTemplateId, setAddTemplateId] = React.useState<string>('promo_banner');
  const [showArchived, setShowArchived] = React.useState(false);
  const [catalogProducts, setCatalogProducts] = React.useState<CatalogProduct[]>([]);
  const [mediaDialog, setMediaDialog] = React.useState<{
    open: boolean;
    accept: 'image' | 'video' | 'all';
    target:
      | 'heroImage'
      | 'heroVideo'
      | 'heroLogo'
      | 'featuredMedia'
      | 'sectionImage'
      | 'sectionVideo'
      | 'sectionPoster';
  }>({ open: false, accept: 'image', target: 'sectionImage' });

  React.useEffect(() => {
    let cancelled = false;
    fetch('/api/products', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { products: [] }))
      .then((data: { products?: CatalogProduct[] }) => {
        if (!cancelled && Array.isArray(data.products)) {
          setCatalogProducts(data.products);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const sortedAll = React.useMemo(
    () => sections.slice().sort((a, b) => a.sortOrder - b.sortOrder),
    [sections]
  );

  const activeList = React.useMemo(
    () => sortedAll.filter((s) => s.status !== 'archived'),
    [sortedAll]
  );
  const archivedList = React.useMemo(
    () => sortedAll.filter((s) => s.status === 'archived'),
    [sortedAll]
  );

  const activeSection =
    sortedAll.find((s) => s.sectionKey === selectedKey) ?? activeList[0] ?? sortedAll[0] ?? null;

  const commitActiveAndArchived = (
    nextActive: ExperienceSectionRecord[],
    nextArchived: ExperienceSectionRecord[]
  ) => {
    const merged = [
      ...nextActive.map((item, idx) => ({ ...item, sortOrder: idx + 1 })),
      ...nextArchived.map((item, idx) => ({
        ...item,
        sortOrder: nextActive.length + idx + 1,
      })),
    ];
    onChange(merged);
  };

  const moveItem = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= activeList.length || fromIndex === toIndex) return;
    const next = activeList.slice();
    const [removed] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, removed);
    commitActiveAndArchived(next, archivedList);
  };

  const patchSection = (
    sectionKey: string,
    updater: (item: ExperienceSectionRecord) => ExperienceSectionRecord
  ) => {
    onChange(sortedAll.map((item) => (item.sectionKey === sectionKey ? updater(item) : item)));
  };

  const updateContentField = (sectionKey: string, field: string, value: unknown) => {
    patchSection(sectionKey, (item) => ({
      ...item,
      content: { ...item.content, [field]: value },
    }));
  };

  const addSelectedSection = () => {
    const tpl =
      SECTION_TEMPLATES.find((t) => t.templateId === addTemplateId) ?? SECTION_TEMPLATES[0];
    const nowIso = new Date().toISOString();
    const key = `${tpl.templateId}-${Date.now().toString().slice(-5)}`.replace(/_/g, '-');
    const newSec: ExperienceSectionRecord = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : key,
      pageId: sortedAll[0]?.pageId ?? '',
      sectionKey: key,
      sectionType: tpl.type,
      title: tpl.defaultTitle,
      sortOrder: activeList.length + 1,
      isVisible: true,
      status: 'draft',
      scheduledPublishAt: null,
      expiresAt: null,
      archivedAt: null,
      content: JSON.parse(JSON.stringify(tpl.defaultContent)) as Record<string, unknown>,
      motionConfig: {
        entrancePreset: 'subtle',
        entranceAnimation: 'fade-up',
        scrollAnimation: 'reveal-once',
        hoverEffect: 'spotlight-glow',
        transitionSpeed: 'normal',
        backgroundMovement: 'static',
        mediaBehavior: 'soft-float',
        intensity: 'balanced',
        respectReducedMotion: true,
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    commitActiveAndArchived([...activeList, newSec], archivedList);
    onSelectKey(key);
  };

  const duplicateSection = (source: ExperienceSectionRecord, indexInActive: number) => {
    const nowIso = new Date().toISOString();
    const baseKey = source.sectionKey.replace(/-copy-\d+$/i, '');
    const key = `${baseKey}-copy-${Date.now().toString().slice(-4)}`;
    const copy: ExperienceSectionRecord = {
      ...source,
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : key,
      sectionKey: key,
      title: `${source.title} (Copy)`,
      status: 'draft',
      scheduledPublishAt: null,
      expiresAt: null,
      archivedAt: null,
      content: JSON.parse(JSON.stringify(source.content)) as Record<string, unknown>,
      motionConfig: { ...source.motionConfig },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const nextActive = activeList.slice();
    nextActive.splice(indexInActive + 1, 0, copy);
    commitActiveAndArchived(nextActive, archivedList);
    onSelectKey(key);
  };

  return (
    <div className="space-y-4">
      {/* Reorderable Active Sections + Add Section Builder */}
      <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-300">
              Page Sections ({activeList.length} active)
            </h3>
            <p className="text-[11px] text-neutral-500">
              Drag rows or use arrows to reorder; hide, schedule, or archive sections individually.
            </p>
          </div>
          {archivedList.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((prev) => !prev)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 text-[11px] font-semibold text-neutral-300 hover:text-white"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archived ({archivedList.length})</span>
            </button>
          )}
        </div>

        {/* Add Section Picker */}
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-[#060608] p-2.5">
          <select
            aria-label="Section type to add"
            value={addTemplateId}
            onChange={(e) => setAddTemplateId(e.target.value)}
            className="flex h-9 min-w-[180px] flex-1 rounded-md border border-white/15 bg-[#0b0b0d] px-2.5 text-xs text-white"
          >
            {SECTION_TEMPLATES.map((tpl) => (
              <option key={tpl.templateId} value={tpl.templateId}>
                + {tpl.label}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="lime"
            size="sm"
            onClick={addSelectedSection}
            className="min-h-[36px] text-xs font-bold"
          >
            <Plus className="mr-1 h-3.5 w-3.5" />
            Add Section
          </Button>
        </div>

        <div className="space-y-2">
          {activeList.map((section, idx) => {
            const isSelected = activeSection?.sectionKey === section.sectionKey;
            const isDirty = modifiedKeys?.has(section.sectionKey);
            return (
              <div
                key={section.sectionKey}
                draggable
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveItem(dragIndex, idx);
                  setDragIndex(null);
                }}
                onDragEnd={() => setDragIndex(null)}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition ${
                  isSelected
                    ? 'border-[#84cc16]/55 bg-[#84cc16]/10'
                    : 'border-white/10 bg-[#060608] hover:border-white/25'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectKey(section.sectionKey)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-neutral-500" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-xs font-semibold text-white">
                        {section.title}
                      </p>
                      {isDirty && (
                        <span
                          title="Modified since published"
                          className="h-1.5 w-1.5 rounded-full bg-amber-400"
                        />
                      )}
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${SECTION_STATUS_BADGE[section.status]}`}
                      >
                        {section.status}
                      </span>
                    </div>
                    <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                      {section.sectionType.replace(/_/g, ' ')}
                    </p>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Move ${section.title} up`}
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, idx - 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${section.title} down`}
                    disabled={idx === activeList.length - 1}
                    onClick={() => moveItem(idx, idx + 1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate section as draft"
                    aria-label={`Duplicate ${section.title}`}
                    onClick={() => duplicateSection(section, idx)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-neutral-400 hover:bg-white/10 hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label={section.isVisible ? `Hide ${section.title}` : `Show ${section.title}`}
                    onClick={() =>
                      patchSection(section.sectionKey, (item) => ({
                        ...item,
                        isVisible: !item.isVisible,
                      }))
                    }
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                      section.isVisible
                        ? 'border-[#84cc16]/40 bg-[#84cc16]/15 text-[#d9f99d]'
                        : 'border-white/10 bg-white/5 text-neutral-500'
                    }`}
                  >
                    {section.isVisible ? (
                      <Eye className="h-3.5 w-3.5" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Archived Sections Recovery Drawer */}
        {showArchived && archivedList.length > 0 && (
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Archived Sections
            </p>
            {archivedList.map((sec) => (
              <div
                key={sec.sectionKey}
                className="flex items-center justify-between gap-2 rounded-xl border border-neutral-800 bg-[#050507] px-3 py-2 text-xs"
              >
                <span className="truncate text-neutral-400">{sec.title}</span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    patchSection(sec.sectionKey, (item) => ({
                      ...item,
                      status: 'draft',
                      archivedAt: null,
                      isVisible: true,
                    }))
                  }
                  className="h-7 border-white/15 bg-white/5 text-[11px] text-white"
                >
                  <RotateCcw className="mr-1 h-3 w-3" />
                  Restore Draft
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Selected Section Editor */}
      {activeSection && (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#0b0b0d] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="min-w-0 flex-1 space-y-1">
              <Label className="text-[10px] uppercase tracking-wider text-neutral-400">
                Section Label
              </Label>
              <Input
                value={activeSection.title}
                onChange={(e) =>
                  patchSection(activeSection.sectionKey, (item) => ({
                    ...item,
                    title: e.target.value,
                  }))
                }
                className="border-white/15 bg-[#050508] text-xs font-semibold text-white"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-[10px] uppercase tracking-wider text-neutral-400">
                Section State
              </Label>
              <select
                value={activeSection.status}
                onChange={(e) => {
                  const nextStatus = e.target.value as ExperienceSectionStatus;
                  patchSection(activeSection.sectionKey, (item) => ({
                    ...item,
                    status: nextStatus,
                    archivedAt:
                      nextStatus === 'archived' ? new Date().toISOString() : null,
                  }));
                }}
                className="flex h-9 rounded-md border border-white/15 bg-[#050508] px-2.5 text-xs text-white"
              >
                <option value="published">Published (Live when page publishes)</option>
                <option value="draft">Draft (Excluded from live site)</option>
                <option value="scheduled">Scheduled Window</option>
                <option value="archived">Archived</option>
              </select>
            </div>
          </div>

          {activeSection.status === 'scheduled' && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="flex items-center gap-1 text-[11px] text-amber-100">
                  <Clock className="h-3 w-3" />
                  Section Publish Time
                </Label>
                <Input
                  type="datetime-local"
                  value={
                    activeSection.scheduledPublishAt
                      ? activeSection.scheduledPublishAt.slice(0, 16)
                      : ''
                  }
                  onChange={(e) =>
                    patchSection(activeSection.sectionKey, (item) => ({
                      ...item,
                      scheduledPublishAt: e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    }))
                  }
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-[11px] text-amber-100">Section Auto-Expire Time</Label>
                <Input
                  type="datetime-local"
                  value={
                    activeSection.expiresAt ? activeSection.expiresAt.slice(0, 16) : ''
                  }
                  onChange={(e) =>
                    patchSection(activeSection.sectionKey, (item) => ({
                      ...item,
                      expiresAt: e.target.value
                        ? new Date(e.target.value).toISOString()
                        : null,
                    }))
                  }
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
            </div>
          )}

          {/* Type-Specific Content Editors */}
          {activeSection.sectionType === 'hero' ? (
            <LandingHeroEditor
              layoutPreset={layoutPreset}
              content={activeSection.content}
              motionConfig={activeSection.motionConfig}
              onSelectLayoutPreset={onSelectLayoutPreset}
              onUpdateField={(field, val) =>
                updateContentField(activeSection.sectionKey, field, val)
              }
              onUpdateMotion={(nextMotion) =>
                patchSection(activeSection.sectionKey, (item) => ({
                  ...item,
                  motionConfig: nextMotion,
                }))
              }
              onOpenMediaPicker={(target) =>
                setMediaDialog({
                  open: true,
                  accept: target === 'heroVideo' ? 'video' : 'image',
                  target,
                })
              }
            />
          ) : activeSection.sectionType === 'marquee' ? (
            <div className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">
                  Marquee Statements (one per line)
                </Label>
                <Textarea
                  rows={5}
                  value={
                    Array.isArray(activeSection.content.items)
                      ? activeSection.content.items.map(String).join('\n')
                      : ''
                  }
                  onChange={(e) =>
                    updateContentField(
                      activeSection.sectionKey,
                      'items',
                      e.target.value
                        .split('\n')
                        .map((line) => line.trim())
                        .filter(Boolean)
                    )
                  }
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
            </div>
          ) : activeSection.sectionType === 'featured_products' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Section Eyebrow</Label>
                  <Input
                    value={asText(activeSection.content.eyebrow)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'eyebrow', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Heading</Label>
                  <Input
                    value={asText(activeSection.content.heading)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'heading', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">CTA Button Label</Label>
                  <Input
                    value={asText(activeSection.content.ctaLabel, 'View Full Menu')}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'ctaLabel', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">CTA Destination</Label>
                  <Input
                    value={asText(activeSection.content.ctaHref, '/menu')}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'ctaHref', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Product Curation Mode</Label>
                  <select
                    value={asText(activeSection.content.selectionMode, 'all')}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'selectionMode',
                        e.target.value
                      )
                    }
                    className="flex h-9 w-full rounded-md border border-white/15 bg-[#050508] px-3 text-xs text-white"
                  >
                    <option value="all">Top Catalog Products (Automatic)</option>
                    <option value="packages">Festive Packages Priority</option>
                    <option value="custom_selection">Hand-Picked Products Below</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Max Cards Shown</Label>
                  <Input
                    type="number"
                    min={1}
                    max={8}
                    value={Number(activeSection.content.maxItems ?? 4)}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'maxItems',
                        Math.min(8, Math.max(1, Number(e.target.value) || 4))
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>

              {asText(activeSection.content.selectionMode, 'all') === 'custom_selection' &&
                catalogProducts.length > 0 && (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                    <p className="text-[11px] font-semibold text-neutral-300">
                      Select Products to Feature:
                    </p>
                    <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                      {catalogProducts.map((prod) => {
                        const selectedSlugs = Array.isArray(activeSection.content.productSlugs)
                          ? activeSection.content.productSlugs.map(String)
                          : [];
                        const checked = selectedSlugs.includes(prod.slug);
                        return (
                          <label
                            key={prod.id}
                            className="flex items-center gap-2 text-xs text-neutral-200"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const nextSlugs = e.target.checked
                                  ? [...selectedSlugs, prod.slug]
                                  : selectedSlugs.filter((s) => s !== prod.slug);
                                updateContentField(
                                  activeSection.sectionKey,
                                  'productSlugs',
                                  nextSlugs
                                );
                              }}
                              className="h-3.5 w-3.5 rounded border-white/25 bg-[#0b0b0d]"
                            />
                            <span className="truncate">{prod.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
            </div>
          ) : activeSection.sectionType === 'video_showcase' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Eyebrow</Label>
                  <Input
                    value={asText(activeSection.content.eyebrow)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'eyebrow', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Headline</Label>
                  <Input
                    value={asText(activeSection.content.heading)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'heading', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Supporting Narrative</Label>
                <Textarea
                  rows={2}
                  value={asText(activeSection.content.subtitle)}
                  onChange={(e) =>
                    updateContentField(activeSection.sectionKey, 'subtitle', e.target.value)
                  }
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Video Background URL (.mp4 / .webm)</Label>
                <div className="flex gap-2">
                  <Input
                    value={asText(activeSection.content.videoUrl)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'videoUrl', e.target.value)
                    }
                    className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setMediaDialog({
                        open: true,
                        accept: 'video',
                        target: 'sectionVideo',
                      })
                    }
                    className="border-white/15 bg-white/5 text-xs text-white"
                  >
                    <Film className="mr-1.5 h-3.5 w-3.5" />
                    Pick Video
                  </Button>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Mobile Alternative Video URL (.mp4 — optional)</Label>
                <Input
                  value={asText(activeSection.content.mobileVideoUrl)}
                  onChange={(e) =>
                    updateContentField(activeSection.sectionKey, 'mobileVideoUrl', e.target.value)
                  }
                  placeholder="/videos/press-mobile.mp4 or https://..."
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">WebM Compressed Alternative URL (.webm — optional)</Label>
                <Input
                  value={asText(activeSection.content.webmUrl)}
                  onChange={(e) =>
                    updateContentField(activeSection.sectionKey, 'webmUrl', e.target.value)
                  }
                  placeholder="/videos/press-loop.webm or https://..."
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-neutral-300">
                <input
                  type="checkbox"
                  checked={activeSection.content.showControls !== false}
                  onChange={(e) =>
                    updateContentField(activeSection.sectionKey, 'showControls', e.target.checked)
                  }
                  className="h-4 w-4 rounded border-white/25 bg-[#050508]"
                />
                Expose accessible Play/Pause &amp; Mute controls
              </label>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Reduced-Motion Fallback Poster Image</Label>
                <div className="flex gap-2">
                  <Input
                    value={asText(activeSection.content.posterUrl, '/images/hero-bottles.png')}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'posterUrl', e.target.value)
                    }
                    className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setMediaDialog({
                        open: true,
                        accept: 'image',
                        target: 'sectionPoster',
                      })
                    }
                    className="border-white/15 bg-white/5 text-xs text-white"
                  >
                    <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
                    Poster
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Overlay CTA Label</Label>
                  <Input
                    value={asText(activeSection.content.primaryCtaLabel)}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'primaryCtaLabel',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Overlay CTA Destination</Label>
                  <Input
                    value={asText(activeSection.content.primaryCtaHref, '/menu')}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'primaryCtaHref',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>
            </div>
          ) : activeSection.sectionType === 'product_collections' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Eyebrow</Label>
                  <Input
                    value={asText(activeSection.content.eyebrow, 'Collections')}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'eyebrow', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Section Heading</Label>
                  <Input
                    value={asText(activeSection.content.heading, 'Explore Signature Collections')}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'heading', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>
              {(() => {
                const collections = Array.isArray(activeSection.content.collections)
                  ? (activeSection.content.collections as Array<{
                      title?: string;
                      subtitle?: string;
                      href?: string;
                      badge?: string;
                    }>)
                  : [];
                return (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-neutral-300">
                        Collection Cards ({collections.length})
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateContentField(activeSection.sectionKey, 'collections', [
                            ...collections,
                            {
                              title: 'New Collection',
                              subtitle: 'Cold-pressed curated assortment',
                              href: '/menu',
                              badge: 'Featured',
                            },
                          ])
                        }
                        className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Add Collection
                      </Button>
                    </div>
                    {collections.map((col, cIdx) => (
                      <div
                        key={cIdx}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-[#0b0b0d] p-2.5 sm:grid-cols-2"
                      >
                        <Input
                          value={col.title ?? ''}
                          placeholder="Collection title"
                          onChange={(e) => {
                            const next = collections.map((row, idx) =>
                              idx === cIdx ? { ...row, title: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'collections', next);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <div className="flex gap-1.5">
                          <Input
                            value={col.badge ?? ''}
                            placeholder="Badge"
                            onChange={(e) => {
                              const next = collections.map((row, idx) =>
                                idx === cIdx ? { ...row, badge: e.target.value } : row
                              );
                              updateContentField(activeSection.sectionKey, 'collections', next);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <button
                            type="button"
                            aria-label="Remove collection card"
                            onClick={() =>
                              updateContentField(
                                activeSection.sectionKey,
                                'collections',
                                collections.filter((_, idx) => idx !== cIdx)
                              )
                            }
                            className="px-2 text-neutral-500 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <Input
                          value={col.subtitle ?? ''}
                          placeholder="Collection description"
                          onChange={(e) => {
                            const next = collections.map((row, idx) =>
                              idx === cIdx ? { ...row, subtitle: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'collections', next);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Input
                          value={col.href ?? '/menu'}
                          placeholder="/menu?category=..."
                          onChange={(e) => {
                            const next = collections.map((row, idx) =>
                              idx === cIdx ? { ...row, href: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'collections', next);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : activeSection.sectionType === 'brand_values' ? (
            <div className="space-y-3">
              {(() => {
                const items = Array.isArray(activeSection.content.items)
                  ? (activeSection.content.items as Array<{
                      prefix?: string;
                      value?: number;
                      suffix?: string;
                      title?: string;
                      copy?: string;
                    }>)
                  : [];
                return (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-neutral-300">
                        Commitment Metrics ({items.length})
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateContentField(activeSection.sectionKey, 'items', [
                            ...items,
                            {
                              prefix: '',
                              value: 100,
                              suffix: '%',
                              title: 'Pure Pressed',
                              copy: 'Freshly bottled daily in Accra',
                            },
                          ])
                        }
                        className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Add Stat
                      </Button>
                    </div>
                    {items.map((stat, sIdx) => (
                      <div
                        key={sIdx}
                        className="grid grid-cols-12 gap-2 rounded-lg border border-white/10 bg-[#0b0b0d] p-2.5"
                      >
                        <Input
                          value={stat.prefix ?? ''}
                          placeholder="Prefix"
                          onChange={(e) => {
                            const next = items.map((row, idx) =>
                              idx === sIdx ? { ...row, prefix: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'items', next);
                          }}
                          className="col-span-3 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Input
                          type="number"
                          value={Number(stat.value ?? 0)}
                          onChange={(e) => {
                            const next = items.map((row, idx) =>
                              idx === sIdx ? { ...row, value: Number(e.target.value) || 0 } : row
                            );
                            updateContentField(activeSection.sectionKey, 'items', next);
                          }}
                          className="col-span-3 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Input
                          value={stat.suffix ?? ''}
                          placeholder="Suffix"
                          onChange={(e) => {
                            const next = items.map((row, idx) =>
                              idx === sIdx ? { ...row, suffix: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'items', next);
                          }}
                          className="col-span-2 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <Input
                          value={stat.title ?? ''}
                          placeholder="Stat Title"
                          onChange={(e) => {
                            const next = items.map((row, idx) =>
                              idx === sIdx ? { ...row, title: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'items', next);
                          }}
                          className="col-span-3 border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <button
                          type="button"
                          aria-label="Remove metric tile"
                          onClick={() =>
                            updateContentField(
                              activeSection.sectionKey,
                              'items',
                              items.filter((_, idx) => idx !== sIdx)
                            )
                          }
                          className="col-span-1 flex items-center justify-center text-neutral-500 hover:text-red-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <Input
                          value={stat.copy ?? ''}
                          placeholder="Supporting copy"
                          onChange={(e) => {
                            const next = items.map((row, idx) =>
                              idx === sIdx ? { ...row, copy: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'items', next);
                          }}
                          className="col-span-12 border-white/15 bg-[#050508] text-xs text-white"
                        />
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          ) : activeSection.sectionType === 'footer' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Footer Wordmark</Label>
                  <Input
                    value={asText(activeSection.content.wordmarkPrefix, 'BRIELLE')}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'wordmarkPrefix',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Footer Subtitle</Label>
                  <Input
                    value={asText(activeSection.content.wordmarkSub, 'JUICI PRESS')}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'wordmarkSub',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs text-neutral-300">Location &amp; Copyright Line</Label>
                  <Input
                    value={asText(
                      activeSection.content.locationText,
                      'Accra, Ghana. All rights reserved.'
                    )}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'locationText', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-neutral-300">
                  <input
                    type="checkbox"
                    checked={activeSection.content.showNavigation !== false}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'showNavigation',
                        e.target.checked
                      )
                    }
                    className="h-4 w-4 rounded border-white/25 bg-[#050508]"
                  />
                  Show Store Navigation Links
                </label>
                <span className="inline-flex items-center rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                  Privacy Policy &amp; Terms of Service locked on
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Eyebrow / Kicker</Label>
                  <Input
                    value={asText(activeSection.content.eyebrow)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'eyebrow', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Heading</Label>
                  <Input
                    value={asText(activeSection.content.heading)}
                    onChange={(e) =>
                      updateContentField(activeSection.sectionKey, 'heading', e.target.value)
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Supporting Narrative</Label>
                <Textarea
                  rows={2}
                  value={asText(activeSection.content.subtitle || activeSection.content.body)}
                  onChange={(e) =>
                    updateContentField(activeSection.sectionKey, 'subtitle', e.target.value)
                  }
                  className="border-white/15 bg-[#050508] text-xs text-white"
                />
              </div>
              {activeSection.sectionType === 'closing_cta' && (
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Heading Accent Highlight</Label>
                  <Input
                    value={asText(activeSection.content.headingHighlight)}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'headingHighlight',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Primary CTA Label</Label>
                  <Input
                    value={asText(
                      activeSection.content.primaryCtaLabel || activeSection.content.ctaLabel
                    )}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'primaryCtaLabel' in activeSection.content
                          ? 'primaryCtaLabel'
                          : 'ctaLabel',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-neutral-300">Primary CTA Destination</Label>
                  <Input
                    value={asText(
                      activeSection.content.primaryCtaHref || activeSection.content.ctaHref
                    )}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'primaryCtaHref' in activeSection.content
                          ? 'primaryCtaHref'
                          : 'ctaHref',
                        e.target.value
                      )
                    }
                    className="border-white/15 bg-[#050508] text-xs text-white"
                  />
                </div>
                {(activeSection.sectionType === 'closing_cta' ||
                  activeSection.sectionType === 'rich_content') && (
                  <>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Secondary CTA Label</Label>
                      <Input
                        value={asText(activeSection.content.secondaryCtaLabel)}
                        onChange={(e) =>
                          updateContentField(
                            activeSection.sectionKey,
                            'secondaryCtaLabel',
                            e.target.value
                          )
                        }
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-neutral-300">Secondary CTA Destination</Label>
                      <Input
                        value={asText(activeSection.content.secondaryCtaHref, '/reviews')}
                        onChange={(e) =>
                          updateContentField(
                            activeSection.sectionKey,
                            'secondaryCtaHref',
                            e.target.value
                          )
                        }
                        className="border-white/15 bg-[#050508] text-xs text-white"
                      />
                    </div>
                  </>
                )}
              </div>
              {activeSection.sectionType === 'rich_content' && (() => {
                const highlights = Array.isArray(activeSection.content.highlights)
                  ? (activeSection.content.highlights as Array<{
                      tag?: string;
                      title?: string;
                      detail?: string;
                    }>)
                  : [];
                return (
                  <div className="space-y-2 rounded-xl border border-white/10 bg-[#050508] p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] font-semibold text-neutral-300">
                        Product / Brand Highlight Cards ({highlights.length})
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          updateContentField(activeSection.sectionKey, 'highlights', [
                            ...highlights,
                            {
                              tag: 'Cold-Pressed',
                              title: 'Fresh Daily Batch',
                              detail: 'Pure fruit juice without added sugar or preservatives.',
                            },
                          ])
                        }
                        className="h-7 border-white/15 bg-white/5 px-2 text-[11px] text-white"
                      >
                        <Plus className="mr-1 h-3 w-3" />
                        Add Highlight
                      </Button>
                    </div>
                    {highlights.map((hl, hIdx) => (
                      <div
                        key={hIdx}
                        className="grid grid-cols-1 gap-2 rounded-lg border border-white/10 bg-[#0b0b0d] p-2.5 sm:grid-cols-2"
                      >
                        <Input
                          value={hl.tag ?? ''}
                          placeholder="Tag"
                          onChange={(e) => {
                            const next = highlights.map((row, idx) =>
                              idx === hIdx ? { ...row, tag: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'highlights', next);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white"
                        />
                        <div className="flex gap-1.5">
                          <Input
                            value={hl.title ?? ''}
                            placeholder="Highlight title"
                            onChange={(e) => {
                              const next = highlights.map((row, idx) =>
                                idx === hIdx ? { ...row, title: e.target.value } : row
                              );
                              updateContentField(activeSection.sectionKey, 'highlights', next);
                            }}
                            className="border-white/15 bg-[#050508] text-xs text-white"
                          />
                          <button
                            type="button"
                            aria-label="Remove highlight card"
                            onClick={() =>
                              updateContentField(
                                activeSection.sectionKey,
                                'highlights',
                                highlights.filter((_, idx) => idx !== hIdx)
                              )
                            }
                            className="px-2 text-neutral-500 hover:text-red-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <Input
                          value={hl.detail ?? ''}
                          placeholder="Detail copy"
                          onChange={(e) => {
                            const next = highlights.map((row, idx) =>
                              idx === hIdx ? { ...row, detail: e.target.value } : row
                            );
                            updateContentField(activeSection.sectionKey, 'highlights', next);
                          }}
                          className="border-white/15 bg-[#050508] text-xs text-white sm:col-span-2"
                        />
                      </div>
                    ))}
                  </div>
                );
              })()}
              <div className="space-y-1">
                <Label className="text-xs text-neutral-300">Optional Spotlight Visual</Label>
                <div className="flex gap-2">
                  <Input
                    value={asText(activeSection.content.primaryMediaUrl)}
                    onChange={(e) =>
                      updateContentField(
                        activeSection.sectionKey,
                        'primaryMediaUrl',
                        e.target.value
                      )
                    }
                    placeholder="/images/hero-bottles.png"
                    className="flex-1 border-white/15 bg-[#050508] text-xs text-white"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setMediaDialog({
                        open: true,
                        accept: 'image',
                        target: 'sectionImage',
                      })
                    }
                    className="border-white/15 bg-white/5 text-xs text-white"
                  >
                    <ImageIcon className="mr-1.5 h-3.5 w-3.5" />
                    Choose Image
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Section-Level Motion Controls */}
          <SectionMotionControls
            motion={activeSection.motionConfig}
            isHero={activeSection.sectionType === 'hero'}
            onChange={(nextMotion) =>
              patchSection(activeSection.sectionKey, (item) => ({
                ...item,
                motionConfig: nextMotion,
              }))
            }
          />
        </div>
      )}

      <MediaAssetPickerDialog
        open={mediaDialog.open}
        onOpenChange={(open) => setMediaDialog((prev) => ({ ...prev, open }))}
        acceptKind={mediaDialog.accept}
        defaultCategory={mediaDialog.accept === 'video' ? 'motion' : 'hero'}
        onSelect={({ url, alt }) => {
          if (!activeSection) return;
          if (mediaDialog.target === 'heroImage' || mediaDialog.target === 'sectionImage') {
            patchSection(activeSection.sectionKey, (item) => ({
              ...item,
              content: { ...item.content, primaryMediaUrl: url, primaryMediaAlt: alt },
            }));
          } else if (mediaDialog.target === 'heroVideo') {
            updateContentField(activeSection.sectionKey, 'backgroundVideoUrl', url);
          } else if (mediaDialog.target === 'heroLogo') {
            updateContentField(activeSection.sectionKey, 'brandLogoAssetUrl', url);
          } else if (mediaDialog.target === 'sectionVideo') {
            updateContentField(activeSection.sectionKey, 'videoUrl', url);
          } else if (mediaDialog.target === 'sectionPoster') {
            updateContentField(activeSection.sectionKey, 'posterUrl', url);
          } else if (mediaDialog.target === 'featuredMedia') {
            const current = Array.isArray(activeSection.content.featuredMedia)
              ? (activeSection.content.featuredMedia as Array<{ url?: string; caption?: string }>)
              : [];
            updateContentField(activeSection.sectionKey, 'featuredMedia', [
              ...current,
              { url, caption: alt },
            ]);
          }
        }}
      />
    </div>
  );
}
