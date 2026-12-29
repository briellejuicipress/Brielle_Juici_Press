import { NextRequest, NextResponse } from 'next/server';
import { paymentApiError } from '@/lib/payments/payment-api-error';
import { processMtnCallback } from '@/lib/payments/process-mtn-callback';
import { rateLimit } from '@/lib/security/rate-limit';

export const dynamic = 'force-dynamic';

const MAX_CALLBACK_BODY_BYTES = 65_536;

async function handleCallback(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:mtn:callback', 120, 60_000);
  if (limited) return limited;

  try {
    const contentLength = Number(request.headers.get('content-length') ?? '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_CALLBACK_BODY_BYTES) {
      return NextResponse.json({ error: 'Callback payload too large' }, { status: 413 });
    }

    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_CALLBACK_BODY_BYTES) {
      return NextResponse.json({ error: 'Callback payload too large' }, { status: 413 });
    }

    const url = new URL(request.url);
    const result = await processMtnCallback({
      rawBody,
      queryReference: url.searchParams.get('reference') ?? url.searchParams.get('referenceId'),
      headerReference: request.headers.get('x-reference-id'),
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return paymentApiError(error);
  }
}

export async function PUT(request: NextRequest) {
  return handleCallback(request);
}

export async function POST(request: NextRequest) {
  return handleCallback(request);
}
