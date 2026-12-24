import { ImageResponse } from 'next/og';
import { SITE_INFO } from '@/lib/seo/site-config';

export const alt = `${SITE_INFO.brandName} — 100% Cold-Pressed Fruit Juice in Accra, Ghana`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#050508',
          color: '#ffffff',
          padding: '64px 72px',
          backgroundImage:
            'radial-gradient(circle at 85% 20%, rgba(132, 204, 22, 0.24), transparent 45%), radial-gradient(circle at 15% 85%, rgba(34, 197, 94, 0.14), transparent 45%)',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              display: 'flex',
              padding: '10px 22px',
              borderRadius: '999px',
              border: '1px solid rgba(255,255,255,0.2)',
              backgroundColor: 'rgba(255,255,255,0.06)',
              fontSize: '18px',
              fontWeight: 700,
              letterSpacing: '0.2em',
            }}
          >
            PURE. FRESH. POWERFUL.
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px', maxWidth: '940px' }}>
          <div style={{ fontSize: '68px', fontWeight: 900, lineHeight: 1.05, letterSpacing: '-0.02em' }}>
            BRIELLE JUICI PRESS
          </div>
          <div style={{ fontSize: '30px', color: '#d4d4d8', lineHeight: 1.35 }}>
            100% Cold-Pressed Fruit Juice &amp; Festive Gift Packages in Accra, Ghana.
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.12)',
            paddingTop: '24px',
            fontSize: '20px',
            color: '#a1a1aa',
          }}
        >
          <span>No Added Sugar · No Added Water · Cold-Pressed Daily</span>
          <span style={{ color: '#84cc16', fontWeight: 700 }}>Accra, Ghana</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
