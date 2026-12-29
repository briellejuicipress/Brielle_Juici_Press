'use client';

import * as React from 'react';
import Image from 'next/image';
import {
  AlertTriangle,
  Bookmark,
  ExternalLink,
  Heart,
  MessageCircle,
  Play,
  Share2,
} from 'lucide-react';
import {
  SOCIAL_FORMAT_LABELS,
  SOCIAL_PLATFORM_CAPABILITIES,
  validateSocialPostForPlatforms,
} from '@/lib/experience/social-capabilities';
import {
  SOCIAL_PLATFORMS,
  type ExperienceBrandSettingsRecord,
  type ExperienceSocialAccountDto,
  type ExperienceSocialPostRecord,
  type ExperienceThemeRecord,
  type SocialPlatform,
} from '@/lib/experience/types';

interface SocialPlatformPreviewProps {
  post: ExperienceSocialPostRecord;
  brand: ExperienceBrandSettingsRecord;
  theme: ExperienceThemeRecord | null;
  accounts: ExperienceSocialAccountDto[];
}

export function SocialPlatformPreview({
  post,
  brand,
  theme,
  accounts,
}: SocialPlatformPreviewProps) {
  const [previewPlatformOverride, setPreviewPlatformOverride] =
    React.useState<SocialPlatform | null>(null);

  const previewPlatform =
    previewPlatformOverride && post.targetPlatforms.includes(previewPlatformOverride)
      ? previewPlatformOverride
      : post.targetPlatforms[0] ?? 'instagram';

  const cap = SOCIAL_PLATFORM_CAPABILITIES[previewPlatform];
  const validation = React.useMemo(
    () =>
      validateSocialPostForPlatforms({
        contentFormat: post.contentFormat,
        caption: post.caption,
        hashtags: post.hashtags,
        videoTitle: post.videoTitle,
        mediaKind: post.mediaKind,
        mediaUrls: post.mediaUrls,
        targetPlatforms: post.targetPlatforms,
        accounts,
        platformOverrides: post.platformOverrides,
      }),
    [post, accounts]
  );

  const customCaption = post.platformOverrides?.[previewPlatform]?.caption;
  const displayCaption = (customCaption ?? post.caption).trim();
  const hashtagsLine = post.hashtags.join(' ');
  const combinedCopy = [displayCaption, hashtagsLine].filter(Boolean).join('\n\n');
  const charOverLimit = combinedCopy.length > cap.maxCaptionLength;

  const mediaUrl = post.mediaUrls[0] || post.coverImageUrl || '/images/hero-bottles.png';
  const accentColor = theme?.tokens.accentBright || '#a3e635';
  const surfaceBg = theme?.tokens.surfaceColor || '#09120b';
  const isVertical =
    post.contentFormat === 'reel' ||
    post.contentFormat === 'story' ||
    post.contentFormat === 'short_video' ||
    previewPlatform === 'tiktok';

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0b0b0d] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#a3e635]">
            Platform Preview ({SOCIAL_FORMAT_LABELS[post.contentFormat]})
          </p>
          <p className="text-[11px] text-neutral-400">
            Brand colors &amp; wordmark synchronized from Brand Studio &amp; Active Theme.
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {SOCIAL_PLATFORMS.filter((p) => post.targetPlatforms.includes(p)).map((platform) => (
            <button
              key={platform}
              type="button"
              onClick={() => setPreviewPlatformOverride(platform)}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider transition ${
                previewPlatform === platform
                  ? 'border-[#84cc16]/60 bg-[#84cc16]/20 text-[#d9f99d]'
                  : 'border-white/10 bg-white/5 text-neutral-400 hover:text-white'
              }`}
            >
              {platform}
            </button>
          ))}
        </div>
      </div>

      {/* Realistic Platform Card */}
      <div className="mx-auto max-w-sm overflow-hidden rounded-2xl border border-white/15 bg-[#050806] shadow-xl">
        {/* Account Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#84cc16]/40 text-[10px] font-bold text-[#d9f99d]"
              style={{ backgroundColor: surfaceBg }}
            >
              {brand.wordmarkPrefix.slice(0, 2)}
            </div>
            <div>
              <p className="text-xs font-bold text-white">{brand.brandName}</p>
              <p className="text-[10px] text-neutral-400">
                {cap.displayName} · {post.timezone}
              </p>
            </div>
          </div>
          <span
            className="rounded-full px-2 py-0.5 text-[9px] font-bold uppercase"
            style={{ backgroundColor: surfaceBg, color: accentColor }}
          >
            {previewPlatform}
          </span>
        </div>

        {/* Media Canvas */}
        <div
          className={`relative w-full overflow-hidden bg-black ${
            isVertical ? 'aspect-[9/14] max-h-[340px]' : 'aspect-square max-h-[290px]'
          }`}
        >
          {post.mediaKind === 'video' ? (
            <div className="relative flex h-full w-full items-center justify-center bg-[#060907]">
              <Image
                src={post.coverImageUrl || '/images/hero-bottles.png'}
                alt={post.title}
                fill
                sizes="380px"
                className="object-cover opacity-80"
              />
              <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/70 text-[#a3e635]">
                <Play className="ml-0.5 h-5 w-5" />
              </div>
              <span className="absolute bottom-2 right-2 z-10 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                Video Preview
              </span>
            </div>
          ) : (
            <Image
              src={mediaUrl}
              alt={post.title}
              fill
              sizes="380px"
              className="object-cover"
            />
          )}

          {post.ctaLabel && (
            <div
              className="absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider shadow"
              style={{ backgroundColor: accentColor, color: '#041106' }}
            >
              <span>{post.ctaLabel}</span>
              <ExternalLink className="h-3 w-3" />
            </div>
          )}
        </div>

        {/* Engagement Actions Chrome */}
        <div className="space-y-2 p-3.5 text-xs">
          <div className="flex items-center justify-between text-neutral-300">
            <div className="flex items-center gap-3">
              <Heart className="h-4 w-4" />
              <MessageCircle className="h-4 w-4" />
              <Share2 className="h-4 w-4" />
            </div>
            <Bookmark className="h-4 w-4" />
          </div>

          {(previewPlatform === 'youtube' || previewPlatform === 'pinterest') && post.videoTitle && (
            <p className="font-serif text-sm font-bold text-white">{post.videoTitle}</p>
          )}

          <p className="whitespace-pre-line text-[11px] leading-relaxed text-neutral-200">
            {combinedCopy || 'Write your caption to preview live platform rendering.'}
          </p>

          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px]">
            <span className={charOverLimit ? 'font-bold text-rose-300' : 'text-neutral-400'}>
              {combinedCopy.length} / {cap.maxCaptionLength} chars
            </span>
            <span className="text-neutral-400">CTA: {post.ctaUrl || '/menu'}</span>
          </div>
        </div>
      </div>

      {/* Format / Capability Alerts */}
      {validation.issues.length > 0 && (
        <div className="space-y-1.5">
          {validation.issues.map((issue, idx) => (
            <div
              key={`${issue.platform}-${issue.code}-${idx}`}
              className={`flex items-start gap-2 rounded-xl border p-2.5 text-[11px] ${
                issue.severity === 'error'
                  ? 'border-rose-400/35 bg-rose-500/10 text-rose-200'
                  : 'border-amber-400/25 bg-amber-500/10 text-amber-100'
              }`}
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
