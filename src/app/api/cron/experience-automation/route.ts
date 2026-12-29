import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { runExperienceAutomationCycle } from '@/lib/experience/automation-engine';

export const dynamic = 'force-dynamic';

function isValidCronBearer(request: NextRequest): { ok: boolean; unconfigured?: boolean } {
  const configured = process.env.CRON_SECRET?.trim() ?? '';
  if (configured.length < 16) {
    return { ok: false, unconfigured: true };
  }

  const authHeader = request.headers.get('authorization')?.trim() ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return { ok: false };
  }
  const provided = authHeader.slice('Bearer '.length).trim();
  const expectedBuf = Buffer.from(configured, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return { ok: false };
  }
  return { ok: timingSafeEqual(expectedBuf, providedBuf) };
}

async function handleCronExecution(request: NextRequest) {
  const auth = isValidCronBearer(request);
  if (auth.unconfigured) {
    return NextResponse.json(
      { error: 'CRON_SECRET is not configured on the server', code: 'CRON_UNCONFIGURED' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
  if (!auth.ok) {
    return NextResponse.json(
      { error: 'Unauthorized scheduler invocation', code: 'UNAUTHORIZED' },
      { status: 401, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }

  const run = await runExperienceAutomationCycle({
    triggerSource: 'cron',
    actorId: null,
  });

  return NextResponse.json(
    {
      ok: run.status !== 'failed',
      run: {
        id: run.id,
        status: run.status,
        tasksExecuted: run.tasksExecuted,
        itemsPublished: run.itemsPublished,
        itemsExpired: run.itemsExpired,
        themesSwitched: run.themesSwitched,
        socialDispatched: run.socialDispatched,
        metricsSynced: run.metricsSynced,
        failuresCount: run.failuresCount,
        completedAt: run.completedAt,
      },
    },
    {
      status: run.status === 'failed' ? 500 : 200,
      headers: { 'Cache-Control': 'private, no-store' },
    }
  );
}

export async function POST(request: NextRequest) {
  return handleCronExecution(request);
}

export async function GET(request: NextRequest) {
  return handleCronExecution(request);
}
