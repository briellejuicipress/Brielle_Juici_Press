import { createElement as h } from 'react';
import { ImageResponse } from 'next/og';

export function GET() {
  return new ImageResponse(
    h(
      'div',
      {
        style: {
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#050508',
          color: '#ffffff',
          fontFamily: 'system-ui, -apple-system, sans-serif',
        },
      },
      h(
        'svg',
        { viewBox: '0 0 32 20', width: '192', height: '120', fill: 'none' },
        h('path', {
          d: 'M16 18C16 18 10 16 7 11C4 6 6 2 6 2C6 2 11 3 14 7C16 9.5 16 14 16 18Z',
          fill: '#ffffff',
        }),
        h('path', {
          d: 'M16 18C16 18 22 15 25 10C28 5 26 1 26 1C26 1 21 2 18 6C16 8.5 16 14 16 18Z',
          fill: '#ffffff',
        }),
        h('path', {
          d: 'M16 18V8',
          stroke: '#050508',
          strokeWidth: '1.2',
          strokeLinecap: 'round',
        })
      ),
      h(
        'div',
        {
          style: {
            marginTop: '24px',
            fontSize: '56px',
            fontWeight: 900,
            letterSpacing: '0.22em',
          },
        },
        'BRIELLE'
      ),
      h(
        'div',
        {
          style: {
            marginTop: '8px',
            fontSize: '20px',
            fontWeight: 600,
            letterSpacing: '0.28em',
            color: '#d4d4d8',
          },
        },
        'JUICI PRESS'
      )
    ),
    { width: 512, height: 512 }
  );
}
