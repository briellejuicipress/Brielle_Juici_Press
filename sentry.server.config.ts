import * as Sentry from '@sentry/nextjs';
import {
  getSharedDataCollectionOptions,
  resolveSentryEnvironment,
  resolveTraceSampleRate,
  scrubSentryLog,
  scrubSentrySpan,
  scrubSentryValue,
} from './src/lib/sentry/config-helpers';

const dsn = process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  Sentry.init({
    dsn,
    environment: resolveSentryEnvironment(process.env.SENTRY_ENVIRONMENT),
    release: process.env.SENTRY_RELEASE || undefined,
    tracesSampleRate: resolveTraceSampleRate(process.env.SENTRY_TRACES_SAMPLE_RATE),
    dataCollection: getSharedDataCollectionOptions(),
    beforeSend: (event) => scrubSentryValue(event) as typeof event,
    beforeSendSpan: (span) => scrubSentrySpan(span),
    beforeSendLog: (log) => scrubSentryLog(log),
    beforeBreadcrumb: (breadcrumb) => scrubSentryValue(breadcrumb) as typeof breadcrumb,
  });
}
