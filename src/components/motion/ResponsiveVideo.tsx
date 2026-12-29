'use client';

import * as React from 'react';
import Image from 'next/image';
import { Film, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isSafeExperienceMediaUrl } from '@/lib/experience/workflow';
import { useMotionEngine } from './MotionEngineContext';

interface ResponsiveVideoProps {
  desktopSrc?: string | null;
  desktopWebmSrc?: string | null;
  mobileSrc?: string | null;
  mobileWebmSrc?: string | null;
  posterUrl: string;
  alt?: string;
  mode?: 'background' | 'showcase' | 'clip';
  showControls?: boolean;
  mutedByDefault?: boolean;
  loop?: boolean;
  className?: string;
  videoClassName?: string;
}

/**
 * Adaptive, bandwidth-aware video component supporting Hero backgrounds, Campaign clips,
 * and Video Showcases with mobile-specific video alternatives, WebM/MP4 format selection,
 * lazy IntersectionObserver loading, poster fallbacks, and accessible playback controls.
 */
export function ResponsiveVideo({
  desktopSrc,
  desktopWebmSrc,
  mobileSrc,
  mobileWebmSrc,
  posterUrl,
  alt = 'BRIELLE JUICI PRESS cold-pressed video showcase',
  mode = 'background',
  showControls = false,
  mutedByDefault = true,
  loop = true,
  className,
  videoClassName,
}: ResponsiveVideoProps) {
  const {
    capabilities,
    canPlayHeroVideo,
    canPlayShowcaseVideo,
    settings,
  } = useMotionEngine();

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = React.useState(mode === 'background');
  const [shouldMountVideo, setShouldMountVideo] = React.useState(mode === 'background');
  const [playing, setPlaying] = React.useState(true);
  const [muted, setMuted] = React.useState(mutedByDefault);
  const [autoplayBlocked, setAutoplayBlocked] = React.useState(false);

  const safeDesktop = desktopSrc && isSafeExperienceMediaUrl(desktopSrc) ? desktopSrc : null;
  const safeDesktopWebm =
    desktopWebmSrc && isSafeExperienceMediaUrl(desktopWebmSrc) ? desktopWebmSrc : null;
  const safeMobile = mobileSrc && isSafeExperienceMediaUrl(mobileSrc) ? mobileSrc : null;
  const safeMobileWebm =
    mobileWebmSrc && isSafeExperienceMediaUrl(mobileWebmSrc) ? mobileWebmSrc : null;
  const safePoster = isSafeExperienceMediaUrl(posterUrl)
    ? posterUrl
    : '/images/hero-bottles.png';

  const isMobile = capabilities.isMobileViewport;
  const activeMp4 = isMobile && safeMobile ? safeMobile : safeDesktop;
  const activeWebm = isMobile && safeMobileWebm ? safeMobileWebm : safeDesktopWebm;
  const hasAnyVideo = Boolean(activeMp4 || activeWebm);

  const allowVideoPlayback =
    hasAnyVideo &&
    (mode === 'background' ? canPlayHeroVideo : canPlayShowcaseVideo) &&
    !(isMobile && settings.mobileFallback.strategy === 'static-gradient') &&
    !(isMobile && settings.mobileFallback.strategy === 'poster-only' && mode === 'background');

  React.useEffect(() => {
    const node = containerRef.current;
    if (!node || !allowVideoPlayback || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) {
          setShouldMountVideo(true);
        }
      },
      { threshold: 0.05, rootMargin: '160px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [allowVideoPlayback]);

  React.useEffect(() => {
    const video = videoRef.current;
    if (!video || !allowVideoPlayback || !shouldMountVideo) return;

    const handleVisibility = () => {
      if (document.hidden || !inView) {
        video.pause();
      } else if (playing) {
        const p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            setAutoplayBlocked(true);
            setPlaying(false);
          });
        }
      }
    };

    handleVisibility();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [allowVideoPlayback, inView, playing, shouldMountVideo]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      const p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => setAutoplayBlocked(true));
      }
      setPlaying(true);
      setAutoplayBlocked(false);
    } else {
      video.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
  };

  return (
    <div
      ref={containerRef}
      data-responsive-video={mode}
      data-video-active={allowVideoPlayback ? 'true' : 'poster-fallback'}
      className={cn('relative overflow-hidden', className)}
    >
      {/* Crisp optimized poster frame always ready for instant paint, mobile Save-Data, and reduced motion */}
      <Image
        src={safePoster}
        alt={alt}
        fill
        unoptimized={!safePoster.startsWith('/')}
        sizes="(max-width: 768px) 100vw, 1280px"
        className={cn(
          'object-cover transition-opacity duration-500',
          allowVideoPlayback && shouldMountVideo && playing && !autoplayBlocked
            ? 'opacity-30'
            : 'opacity-100',
          videoClassName
        )}
      />

      {allowVideoPlayback && shouldMountVideo && (
        <video
          ref={videoRef}
          autoPlay
          muted={muted}
          loop={loop}
          playsInline
          preload={mode === 'background' ? 'metadata' : 'none'}
          poster={safePoster}
          aria-label={showControls ? alt : undefined}
          aria-hidden={!showControls || undefined}
          className={cn(
            'relative z-[1] h-full w-full object-cover motion-reduce:hidden',
            mode === 'background' ? 'pointer-events-none' : '',
            videoClassName
          )}
        >
          {activeWebm && <source src={activeWebm} type="video/webm" />}
          {activeMp4 && <source src={activeMp4} type="video/mp4" />}
        </video>
      )}

      {(showControls || autoplayBlocked) && allowVideoPlayback && (
        <div className="absolute bottom-3 right-3 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={togglePlay}
            aria-label={playing ? 'Pause promotional video' : 'Play promotional video'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-full border border-white/25 bg-black/75 px-3 text-xs font-semibold text-white backdrop-blur-md transition hover:border-[#84cc16]/60 hover:bg-black/90"
          >
            {playing ? <Pause className="h-4 w-4 text-[#a3e635]" /> : <Play className="h-4 w-4 text-[#a3e635]" />}
            <span>{playing ? 'Pause' : 'Play'}</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/25 bg-black/75 px-3 text-xs font-semibold text-white backdrop-blur-md transition hover:border-[#84cc16]/60 hover:bg-black/90"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4 text-[#a3e635]" />}
          </button>
        </div>
      )}

      {!allowVideoPlayback && mode !== 'background' && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-medium text-neutral-300 backdrop-blur-sm">
          <Film className="h-3 w-3 text-[#a3e635]" aria-hidden="true" />
          <span>Static poster active (battery / reduced-motion friendly)</span>
        </div>
      )}
    </div>
  );
}
