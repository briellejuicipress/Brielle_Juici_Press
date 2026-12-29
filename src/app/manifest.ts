import type { MetadataRoute } from 'next';
import { SITE_INFO } from '@/lib/seo/site-config';
import { DEFAULT_BRAND_SETTINGS } from '@/lib/experience/defaults';
import { getStorefrontExperience } from '@/lib/experience/server';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const experience = await getStorefrontExperience('/').catch(() => null);
  const brand = experience?.brand ?? DEFAULT_BRAND_SETTINGS;
  const iconsCfg = brand.iconographyManifest;
  const v = iconsCfg?.cacheVersion ?? 1;
  const stamp = (src: string) =>
    v > 1 && src !== '/favicon.ico' ? `${src}${src.includes('?') ? '&' : '?'}v=${v}` : src;

  const iconEntries: NonNullable<MetadataRoute.Manifest['icons']> = [
    {
      src: stamp(iconsCfg?.faviconUrl || '/favicon.ico'),
      sizes: 'any',
      type: 'image/x-icon',
    },
  ];

  if (iconsCfg?.pwaIcon192Url) {
    iconEntries.push({
      src: stamp(iconsCfg.pwaIcon192Url),
      sizes: '192x192',
      type: iconsCfg.pwaIcon192Url.endsWith('.webp') ? 'image/webp' : 'image/png',
    });
  }

  if (iconsCfg?.pwaIcon512Url) {
    iconEntries.push({
      src: stamp(iconsCfg.pwaIcon512Url),
      sizes: '512x512',
      type: iconsCfg.pwaIcon512Url.endsWith('.webp') ? 'image/webp' : 'image/png',
    });
  }

  return {
    name: brand.brandName || SITE_INFO.brandName,
    short_name: brand.wordmarkPrefix || SITE_INFO.shortName,
    description: brand.description || SITE_INFO.defaultDescription,
    start_url: '/',
    display: 'standalone',
    background_color: brand.colorTokens?.backgroundSecondary || '#050508',
    theme_color: brand.colorTokens?.backgroundPrimary || '#050508',
    icons: iconEntries,
  };
}
