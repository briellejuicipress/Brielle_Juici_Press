import { captureRouterTransitionStart } from '@sentry/nextjs';
import '../sentry.client.config';

export function onRouterTransitionStart(url: string, navigationType: 'push' | 'replace' | 'traverse'): void {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;

  captureRouterTransitionStart(url, navigationType);
}
