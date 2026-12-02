import * as Sentry from '@sentry/nextjs';
import {
  getSharedDataCollectionOptions,
  resolveSentryEnvironment,
  resolveTraceSampleRate,
  scrubSentryLog,
  scrubSentrySpan,
  scrubSentryValue,
} from './src/lib/sentry/config-helpers';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: resolveSentryEnvironment(process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT),
    release: process.env.NEXT_PUBLIC_SENTRY_RELEASE || process.env.SENTRY_RELEASE || undefined,
    tracesSampleRate: resolveTraceSampleRate(process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE),
    integrations: [Sentry.browserTracingIntegration()],
    dataCollection: getSharedDataCollectionOptions(),
    beforeSend: (event) => scrubSentryValue(event) as typeof event,
    beforeSendSpan: (span) => scrubSentrySpan(span),
    beforeSendLog: (log) => scrubSentryLog(log),
    beforeBreadcrumb: (breadcrumb) => scrubSentryValue(breadcrumb) as typeof breadcrumb,
  });
}
