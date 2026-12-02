'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import * as Sentry from '@sentry/nextjs';

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: Error & { digest?: string };
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  const handleRetry = () => {
    if (typeof retry === 'function') {
      retry();
      return;
    }
    reset?.();
  };

  return (
    <html lang="en-GH">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          backgroundColor: '#050508',
          color: '#f8fafc',
          fontFamily:
            'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        }}
      >
        <main
          style={{
            width: '100%',
            maxWidth: '460px',
            borderRadius: '20px',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            backgroundColor: '#0e1015',
            padding: '32px',
            boxShadow: '0 24px 60px rgba(0, 0, 0, 0.45)',
          }}
        >
          <p
            style={{
              margin: '0 0 10px',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#a3e635',
            }}
          >
            BRIELLE JUICI PRESS
          </p>
          <h1
            style={{
              margin: '0 0 12px',
              fontSize: '24px',
              lineHeight: 1.2,
              fontWeight: 700,
              color: '#ffffff',
            }}
          >
            Something unexpected happened
          </h1>
          <p
            style={{
              margin: '0 0 24px',
              fontSize: '14px',
              lineHeight: 1.6,
              color: '#94a3b8',
            }}
          >
            We have recorded this issue for our engineering team. You can retry loading the page or
            return to the storefront.
          </p>
          {error.digest ? (
            <p
              style={{
                margin: '0 0 24px',
                padding: '10px 12px',
                borderRadius: '10px',
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '12px',
                color: '#cbd5e1',
              }}
            >
              Reference: {error.digest}
            </p>
          ) : null}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
            <button
              type="button"
              onClick={handleRetry}
              style={{
                cursor: 'pointer',
                borderRadius: '9999px',
                border: 'none',
                backgroundColor: '#a3e635',
                color: '#050508',
                padding: '10px 20px',
                fontSize: '14px',
                fontWeight: 700,
              }}
            >
              Try again
            </button>
            <Link
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '9999px',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                backgroundColor: 'transparent',
                color: '#f8fafc',
                textDecoration: 'none',
                padding: '10px 20px',
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              Return home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
