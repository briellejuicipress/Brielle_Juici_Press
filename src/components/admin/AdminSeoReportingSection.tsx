'use client';

import * as React from 'react';
import Link from 'next/link';
import { ExternalLink, SearchCheck, ShieldCheck } from 'lucide-react';
import { useAnalyticsData } from '@/hooks/use-analytics-data';

interface SeoReadinessPayload {
  siteUrl: string;
  googleVerificationMetaConfigured: boolean;
  bingVerificationMetaConfigured: boolean;
  ga4Configured: boolean;
  ga4ConsentAware: boolean;
  activeProductsCount: number;
  publishedArticlesCount: number;
  indexableCoreRoutes: string[];
  discoveryEndpoints: string[];
  trackedGa4Events: string[];
}

const EXTERNAL_REPORTING_METRICS = [
  { metric: 'Organic Search Traffic (Sessions)', source: 'GA4 (Default Channel Group: Organic Search)' },
  { metric: 'Search Impressions & Clicks', source: 'Google Search Console Performance Report' },
  { metric: 'Click-Through Rate (CTR) & Avg Position', source: 'Google Search Console Pages & Queries' },
  { metric: 'Indexed vs Excluded Pages', source: 'Google Search Console Indexing Report' },
  { metric: 'Top Search Queries & Product Performance', source: 'GSC Queries filtered by /catalog/ & /menu' },
  { metric: 'Organic Conversions & Revenue (GHS)', source: 'GA4 purchase events (deduplicated by orderNumber)' },
] as const;

export function AdminSeoReportingSection() {
  const { data, loading, error } = useAnalyticsData<SeoReadinessPayload>(
    '/api/admin/analytics/seo-readiness',
    []
  );

  return (
    <section
      aria-labelledby="seo-readiness-heading"
      className="animate-rise rounded-2xl border border-white/8 bg-[#0b0b0b] p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/8 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-lime-400">
            <SearchCheck className="h-4 w-4" />
          </div>
          <div>
            <h3 id="seo-readiness-heading" className="text-base font-bold text-white">
              Search Console, Bing &amp; GA4 Telemetry Status
            </h3>
            <p className="text-xs text-neutral-400">
              Live site configuration and external SEO reporting checklist (no fabricated search metrics).
            </p>
          </div>
        </div>
        {data && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              href="/sitemap.xml"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-neutral-300 hover:text-white"
            >
              <span>/sitemap.xml</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              href="/robots.txt"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-mono text-[11px] text-neutral-300 hover:text-white"
            >
              <span>/robots.txt</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>

      {error && (
        <p className="text-xs text-neutral-400">
          Could not verify live SEO configuration state right now.
        </p>
      )}

      {!loading && data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-1">
            <span className="text-neutral-400">Google Verification Tag</span>
            <p className="text-sm font-bold text-white">
              {data.googleVerificationMetaConfigured ? 'Meta Tag Set' : 'Not Configured'}
            </p>
            <p className="text-[11px] text-neutral-500">
              NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION (or use DNS TXT)
            </p>
          </div>

          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-1">
            <span className="text-neutral-400">GA4 Measurement (Consent-Aware)</span>
            <p className="text-sm font-bold text-white">
              {data.ga4Configured ? 'Configured & Consent-Gated' : 'Not Connected'}
            </p>
            <p className="text-[11px] text-neutral-500">
              {data.trackedGa4Events.length} e-commerce events instrumented
            </p>
          </div>

          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-1">
            <span className="text-neutral-400">Bing Verification Tag</span>
            <p className="text-sm font-bold text-white">
              {data.bingVerificationMetaConfigured ? 'Meta Tag Set' : 'Not Configured'}
            </p>
            <p className="text-[11px] text-neutral-500">
              NEXT_PUBLIC_BING_SITE_VERIFICATION (or GSC import)
            </p>
          </div>

          <div className="rounded-xl border border-white/8 bg-white/[0.02] p-3.5 space-y-1">
            <span className="text-neutral-400">Indexable Store URLs</span>
            <p className="text-sm font-bold text-lime-400">
              {data.indexableCoreRoutes.length + data.activeProductsCount + data.publishedArticlesCount} URLs
            </p>
            <p className="text-[11px] text-neutral-500">
              {data.activeProductsCount} active products · {data.publishedArticlesCount} published guides
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2 text-xs">
        <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-lime-400" />
            <span>External Reporting Metrics Map</span>
          </div>
          <div className="divide-y divide-white/5">
            {EXTERNAL_REPORTING_METRICS.map((row) => (
              <div key={row.metric} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="font-medium text-neutral-200">{row.metric}</span>
                <span className="text-[11px] text-neutral-400">{row.source}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/8 bg-white/[0.02] p-4 space-y-2.5">
          <p className="font-bold text-white">Owner External Account Checklist (Pending Verification Until Completed)</p>
          <ul className="space-y-1.5 text-[11px] leading-relaxed text-neutral-400 list-disc pl-4">
            <li>
              <strong className="text-neutral-200">Google Search Console:</strong> Add canonical production domain property (<code className="font-mono text-neutral-300">{data?.siteUrl ?? 'https://briellejuicipress.com'}</code>), verify via DNS TXT or <code className="font-mono text-neutral-300">NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION</code>, and submit <code className="font-mono text-neutral-300">/sitemap.xml</code>.
            </li>
            <li>
              <strong className="text-neutral-200">Google Analytics 4:</strong> Create a Web stream in GA4, set <code className="font-mono text-neutral-300">NEXT_PUBLIC_GA_MEASUREMENT_ID</code> in Vercel env vars, redeploy, and link GA4 to Search Console.
            </li>
            <li>
              <strong className="text-neutral-200">Bing Webmaster Tools:</strong> Verify via <code className="font-mono text-neutral-300">NEXT_PUBLIC_BING_SITE_VERIFICATION</code> or import directly from Search Console, then submit <code className="font-mono text-neutral-300">/sitemap.xml</code>.
            </li>
            <li>
              <strong className="text-neutral-200">Google Business Profile:</strong> Claim/verify <strong className="text-neutral-200">BRIELLE JUICI PRESS</strong> at Janelle Apartment, Adjei-Kojo, Accra with matching phone numbers and hours (`8:00am - 8:00pm`).
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
