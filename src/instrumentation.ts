import type { Instrumentation } from 'next';

function sentryEnabled(): boolean {
  return Boolean(process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN);
}

export async function register(): Promise<void> {
  if (!sentryEnabled()) return;

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('../sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('../sentry.edge.config');
  }
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (!sentryEnabled()) return;

  const { captureRequestError, withScope } = await import('@sentry/nextjs');
  const header = request.headers['x-request-id'];
  const requestId = Array.isArray(header) ? header[0] : header;

  await withScope(async (scope) => {
    if (requestId) scope.setTag('request_id', requestId);
    await captureRequestError(error, request, context);
  });
};
