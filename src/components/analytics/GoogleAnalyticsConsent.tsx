'use client';

import * as React from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ANALYTICS_CONSENT_EVENT,
  isNonTrackableRoute,
  readStoredAnalyticsConsent,
  resolveGaMeasurementId,
  sanitizeAnalyticsPagePath,
  trackPageView,
  writeStoredAnalyticsConsent,
  type AnalyticsConsentState,
} from '@/lib/analytics/ga4';

interface GoogleAnalyticsConsentProps {
  cspNonce?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export const OPEN_CONSENT_BANNER_EVENT = 'brielle:open-analytics-consent';

function GoogleAnalyticsTracker({
  gaId,
  cspNonce,
  consent,
}: {
  gaId: string;
  cspNonce?: string;
  consent: AnalyticsConsentState;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchString = searchParams.toString();
  const configuredRef = React.useRef(false);
  const lastTrackedPathRef = React.useRef<string>('');

  React.useEffect(() => {
    if (consent !== 'granted' || isNonTrackableRoute(pathname)) return;

    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function gtag(...args: unknown[]) {
        window.dataLayer?.push(args);
      };
    }

    if (!configuredRef.current) {
      configuredRef.current = true;
      window.gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
      });
      window.gtag('js', new Date());
      window.gtag('config', gaId, {
        send_page_view: false,
        anonymize_ip: true,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
      });

      if (!document.getElementById('brielle-ga4-script')) {
        const script = document.createElement('script');
        script.id = 'brielle-ga4-script';
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`;
        if (cspNonce) {
          script.nonce = cspNonce;
        }
        document.head.appendChild(script);
      }
    }

    const sanitized = sanitizeAnalyticsPagePath(pathname ?? '/', searchString);
    if (lastTrackedPathRef.current !== sanitized) {
      lastTrackedPathRef.current = sanitized;
      trackPageView(pathname ?? '/', searchString, document.title);
    }
  }, [consent, cspNonce, gaId, pathname, searchString]);

  return null;
}

export function GoogleAnalyticsConsent({ cspNonce }: GoogleAnalyticsConsentProps) {
  const pathname = usePathname();
  const gaId = resolveGaMeasurementId();
  const [consent, setConsent] = React.useState<AnalyticsConsentState>('unset');
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => {
    queueMicrotask(() => {
      setMounted(true);
      setConsent(readStoredAnalyticsConsent());
    });

    const onConsentChange = () => {
      setConsent(readStoredAnalyticsConsent());
    };
    const onOpenBanner = () => {
      setConsent('unset');
    };

    window.addEventListener(ANALYTICS_CONSENT_EVENT, onConsentChange);
    window.addEventListener(OPEN_CONSENT_BANNER_EVENT, onOpenBanner);
    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, onConsentChange);
      window.removeEventListener(OPEN_CONSENT_BANNER_EVENT, onOpenBanner);
    };
  }, []);

  if (!gaId) {
    return null;
  }

  const isAdmin = isNonTrackableRoute(pathname);
  const showBanner = mounted && !isAdmin && consent === 'unset';

  return (
    <>
      {!isAdmin && (
        <React.Suspense fallback={null}>
          <GoogleAnalyticsTracker gaId={gaId} cspNonce={cspNonce} consent={consent} />
        </React.Suspense>
      )}

      {showBanner && (
        <aside
          aria-label="Analytics consent preference"
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-4 right-4 z-40 rounded-2xl border border-white/15 bg-[#0b0b0b]/95 p-4 text-xs text-neutral-300 shadow-2xl backdrop-blur-md sm:right-auto sm:max-w-sm md:bottom-4"
        >
          <p className="font-semibold text-white">Privacy-Safe Storefront Analytics</p>
          <p className="mt-1 leading-relaxed text-neutral-400">
            Allow privacy-safe Google Analytics 4 measurement to help improve juice discovery and
            checkout performance. Payment and personal details are never tracked.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                writeStoredAnalyticsConsent('granted');
                setConsent('granted');
              }}
              className="cta-base min-h-[44px] rounded-xl bg-white px-4 py-2 font-bold text-black hover:bg-neutral-200 transition-colors"
            >
              Accept Analytics
            </button>
            <button
              type="button"
              onClick={() => {
                writeStoredAnalyticsConsent('denied');
                if (typeof window.gtag === 'function') {
                  window.gtag('consent', 'update', {
                    analytics_storage: 'denied',
                    ad_storage: 'denied',
                    ad_user_data: 'denied',
                    ad_personalization: 'denied',
                  });
                }
                setConsent('denied');
              }}
              className="cta-base min-h-[44px] rounded-xl border border-white/15 px-4 py-2 font-semibold text-neutral-300 hover:bg-white/5 hover:text-white transition-colors"
            >
              Decline
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
