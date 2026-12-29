import type {
  CampaignConflictItem,
  ExperienceCampaignCoordinatedPlacements,
  ExperienceCampaignRecord,
  ExperienceHomepagePublicitySettings,
  ExperienceRecurrenceRule,
  ExperienceThemeRecord,
} from './types.ts';
import { isWithinPublicationWindow } from './workflow.ts';

function durationMsOf(campaign: {
  scheduledPublishAt: string | null;
  expiresAt: string | null;
}): number {
  if (!campaign.scheduledPublishAt || !campaign.expiresAt) {
    return Number.MAX_SAFE_INTEGER;
  }
  const s = Date.parse(campaign.scheduledPublishAt);
  const e = Date.parse(campaign.expiresAt);
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return Number.MAX_SAFE_INTEGER;
  return e - s;
}

/**
 * Computes the next scheduled [start, end] occurrence window for a recurring campaign.
 * Returns null when the campaign is non-recurring or recurrenceEndAt has passed.
 */
export function computeNextRecurrenceWindow(params: {
  scheduledPublishAt: string | null;
  expiresAt: string | null;
  publishedAt?: string | null;
  recurrenceRule: ExperienceRecurrenceRule;
  recurrenceInterval?: number;
  recurrenceEndAt?: string | null;
  now?: Date;
}): { nextStartIso: string; nextEndIso: string | null } | null {
  if (params.recurrenceRule === 'none') return null;

  const interval = Math.max(1, Math.min(365, params.recurrenceInterval ?? 1));
  const nowMs = (params.now ?? new Date()).getTime();
  const baseStartMs = params.scheduledPublishAt
    ? Date.parse(params.scheduledPublishAt)
    : params.publishedAt
      ? Date.parse(params.publishedAt)
      : NaN;

  if (Number.isNaN(baseStartMs)) return null;

  const baseEndMs = params.expiresAt ? Date.parse(params.expiresAt) : NaN;
  const spanMs =
    !Number.isNaN(baseEndMs) && baseEndMs > baseStartMs
      ? baseEndMs - baseStartMs
      : 24 * 60 * 60 * 1000;

  const cursor = new Date(baseStartMs);
  for (let step = 0; step < 500; step += 1) {
    if (params.recurrenceRule === 'daily') {
      cursor.setUTCDate(cursor.getUTCDate() + interval);
    } else if (params.recurrenceRule === 'weekly') {
      cursor.setUTCDate(cursor.getUTCDate() + interval * 7);
    } else if (params.recurrenceRule === 'monthly') {
      cursor.setUTCMonth(cursor.getUTCMonth() + interval);
    } else if (params.recurrenceRule === 'annual') {
      cursor.setUTCFullYear(cursor.getUTCFullYear() + interval);
    }

    if (cursor.getTime() + spanMs > nowMs) {
      break;
    }
  }

  const nextStartMs = cursor.getTime();
  if (params.recurrenceEndAt) {
    const capMs = Date.parse(params.recurrenceEndAt);
    if (!Number.isNaN(capMs) && nextStartMs > capMs) {
      return null;
    }
  }

  return {
    nextStartIso: new Date(nextStartMs).toISOString(),
    nextEndIso: new Date(nextStartMs + spanMs).toISOString(),
  };
}

/**
 * Ranks active campaigns strictly by:
 * 1. Explicit priority ascending (1 beats 10)
 * 2. Exclusive lock conflict mode
 * 3. High-impact flag
 * 4. Tightest time window specificity
 * 5. Most recently published timestamp
 */
export function sortCampaignsByPriority(
  campaigns: readonly ExperienceCampaignRecord[]
): ExperienceCampaignRecord[] {
  return [...campaigns].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    const lockA = a.conflictResolution === 'exclusive_lock' ? 0 : 1;
    const lockB = b.conflictResolution === 'exclusive_lock' ? 0 : 1;
    if (lockA !== lockB) return lockA - lockB;
    if (a.isHighImpact !== b.isHighImpact) return a.isHighImpact ? -1 : 1;
    const durA = durationMsOf(a);
    const durB = durationMsOf(b);
    if (durA !== durB) return durA - durB;
    return Date.parse(b.publishedAt ?? '1970-01-01T00:00:00Z') - Date.parse(a.publishedAt ?? '1970-01-01T00:00:00Z');
  });
}

function windowsOverlap(
  a: { scheduledPublishAt: string | null; expiresAt: string | null },
  b: { scheduledPublishAt: string | null; expiresAt: string | null }
): boolean {
  const aStart = a.scheduledPublishAt ? Date.parse(a.scheduledPublishAt) : Number.NEGATIVE_INFINITY;
  const aEnd = a.expiresAt ? Date.parse(a.expiresAt) : Number.POSITIVE_INFINITY;
  const bStart = b.scheduledPublishAt ? Date.parse(b.scheduledPublishAt) : Number.NEGATIVE_INFINITY;
  const bEnd = b.expiresAt ? Date.parse(b.expiresAt) : Number.POSITIVE_INFINITY;
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Detects conflicting scheduled/published campaigns competing for the same placement
 * (Hero override, Homepage Banner slot, or Seasonal Theme activation) and identifies
 * the deterministic winner.
 */
export function detectScheduleOverlapConflicts(
  campaigns: readonly ExperienceCampaignRecord[],
  themes: readonly ExperienceThemeRecord[] = []
): CampaignConflictItem[] {
  const conflicts: CampaignConflictItem[] = [];
  const activeOrScheduled = sortCampaignsByPriority(
    campaigns.filter((c) => c.status === 'published' || c.status === 'scheduled')
  );

  for (let i = 0; i < activeOrScheduled.length; i += 1) {
    for (let j = i + 1; j < activeOrScheduled.length; j += 1) {
      const winner = activeOrScheduled[i];
      const other = activeOrScheduled[j];
      if (
        winner.conflictResolution === 'stackable' &&
        other.conflictResolution === 'stackable'
      ) {
        continue;
      }
      if (!windowsOverlap(winner, other)) continue;

      const bothHero =
        Boolean(winner.coordinatedPlacements?.heroOverride?.enabled) &&
        Boolean(other.coordinatedPlacements?.heroOverride?.enabled);

      if (bothHero) {
        conflicts.push({
          slot: 'hero_override',
          winnerCampaignId: winner.id,
          winnerTitle: winner.title,
          supersededCampaignId: other.id,
          supersededTitle: other.title,
          reason: `"${winner.title}" (priority ${winner.priority}) supersedes "${other.title}" (priority ${other.priority}) for Homepage Hero Override during overlapping dates.`,
        });
      } else if (
        winner.placement === other.placement &&
        winner.conflictResolution !== 'stackable'
      ) {
        conflicts.push({
          slot: winner.placement,
          winnerCampaignId: winner.id,
          winnerTitle: winner.title,
          supersededCampaignId: other.id,
          supersededTitle: other.title,
          reason: `"${winner.title}" (priority ${winner.priority}) takes "${winner.placement}" ahead of "${other.title}" (priority ${other.priority}).`,
        });
      }
    }
  }

  const seasonalThemes = themes
    .filter(
      (t) =>
        !t.isDefaultBrand &&
        (t.status === 'published' || t.status === 'scheduled')
    )
    .sort((a, b) => a.priorityOrder - b.priorityOrder);

  for (let i = 0; i < seasonalThemes.length; i += 1) {
    for (let j = i + 1; j < seasonalThemes.length; j += 1) {
      const winTheme = seasonalThemes[i];
      const loseTheme = seasonalThemes[j];
      if (!windowsOverlap(winTheme, loseTheme)) continue;
      conflicts.push({
        slot: 'seasonal_theme',
        winnerCampaignId: winTheme.id,
        winnerTitle: winTheme.name,
        supersededCampaignId: loseTheme.id,
        supersededTitle: loseTheme.name,
        reason: `Theme "${winTheme.name}" (${winTheme.priorityTier}, order ${winTheme.priorityOrder}) takes precedence over "${loseTheme.name}".`,
      });
    }
  }

  return conflicts;
}

export interface ResolvedCampaignOrchestration {
  rankedCampaigns: ExperienceCampaignRecord[];
  winningCampaign: ExperienceCampaignRecord | null;
  heroOverride: ExperienceCampaignCoordinatedPlacements['heroOverride'] | null;
  landingPromo: ExperienceCampaignCoordinatedPlacements['landingPromo'] | null;
  videoConfig: ExperienceCampaignCoordinatedPlacements['videoConfig'] | null;
  featuredProductSlugs: string[];
  conflicts: CampaignConflictItem[];
}

export function resolveCampaignOrchestration(params: {
  campaigns: readonly ExperienceCampaignRecord[];
  publicitySettings: ExperienceHomepagePublicitySettings;
  routePath: string;
  now?: Date;
}): ResolvedCampaignOrchestration {
  const now = params.now ?? new Date();
  const allowedIds = new Set(params.publicitySettings.activeCampaignIds);

  const live = params.campaigns
    .filter((campaign) => isWithinPublicationWindow(campaign, now))
    .filter((campaign) => {
      if (params.routePath === '/') {
        if (!params.publicitySettings.homepagePublicityEnabled) return false;
        if (!campaign.showOnHomepage) return false;
        if (allowedIds.size > 0 && !allowedIds.has(campaign.id)) return false;
      }
      return true;
    });

  const ranked = sortCampaignsByPriority(live);
  const conflicts = detectScheduleOverlapConflicts(ranked);

  const winningHeroCamp =
    params.publicitySettings.showCampaignHero
      ? ranked.find((c) => c.coordinatedPlacements?.heroOverride?.enabled)
      : undefined;
  const winningPromoCamp = ranked.find(
    (c) => c.coordinatedPlacements?.landingPromo?.enabled
  );
  const winningVideoCamp = ranked.find(
    (c) => c.coordinatedPlacements?.videoConfig?.enabled
  );

  const slugSet = new Set<string>();
  if (params.publicitySettings.showCampaignFeaturedProducts) {
    for (const c of ranked) {
      for (const s of c.featuredProductSlugs ?? []) {
        if (s.trim()) slugSet.add(s.trim());
      }
    }
  }

  return {
    rankedCampaigns: ranked,
    winningCampaign: winningHeroCamp ?? winningPromoCamp ?? ranked[0] ?? null,
    heroOverride: winningHeroCamp?.coordinatedPlacements?.heroOverride ?? null,
    landingPromo: winningPromoCamp?.coordinatedPlacements?.landingPromo ?? null,
    videoConfig: winningVideoCamp?.coordinatedPlacements?.videoConfig ?? null,
    featuredProductSlugs: Array.from(slugSet).slice(0, 12),
    conflicts,
  };
}
