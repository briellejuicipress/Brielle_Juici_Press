import { NextRequest } from 'next/server';
import { logInfo } from '@/lib/logging';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const marker = request.nextUrl.searchParams.get('marker') ?? String(Date.now());

  logInfo(`Sentry verification structured log ${marker}`, {
    scope: 'sentry.verify',
    probeId: marker,
  });

  throw new Error(`Sentry test error ${marker}`);
}
