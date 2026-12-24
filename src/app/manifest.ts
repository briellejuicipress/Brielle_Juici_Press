import type { MetadataRoute } from 'next';
import { SITE_INFO } from '@/lib/seo/site-config';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_INFO.brandName,
    short_name: SITE_INFO.shortName,
    description: SITE_INFO.defaultDescription,
    start_url: '/',
    display: 'standalone',
    background_color: '#050508',
    theme_color: '#050508',
    icons: [
      {
        src: '/favicon.ico',
        sizes: 'any',
        type: 'image/x-icon',
      },
    ],
  };
}
