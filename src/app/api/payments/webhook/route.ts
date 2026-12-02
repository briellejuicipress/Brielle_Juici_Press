import { NextRequest, NextResponse } from 'next/server';
import { logError } from '@/lib/logging';
import { rateLimit } from '@/lib/security/rate-limit';
import { processPaymentWebhook } from '@/lib/payments/process-payment-webhook';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'payments:webhook', 300, 60_000);
  if (limited) return limited;

  let rawBody: Buffer;
  try {
    rawBody = Buffer.from(await request.arrayBuffer());
  } catch {
    return NextResponse.json({ error: 'Unable to read webhook body', code: 'INVALID_BODY' }, { status: 400 });
  }

  if (rawBody.length === 0 || rawBody.length > 1_000_000) {
    return NextResponse.json({ error: 'Invalid webhook body size', code: 'INVALID_BODY' }, { status: 413 });
  }

  let result: Awaited<ReturnType<typeof processPaymentWebhook>>;
  try {
    result = await processPaymentWebhook({
      rawBody,
      signatureHeader: request.headers.get('paystack-signature'),
      legacySignatureHeader: request.headers.get('x-paystack-signature'),
    });
  } catch (error) {
    logError('Payment webhook processing failed', error, { scope: 'payments.webhook' });
    return NextResponse.json({ error: 'Webhook processing failed', code: 'WEBHOOK_ERROR' }, { status: 503 });
  }

  return NextResponse.json(
    {
      received: true,
      status: result.status,
      event: result.event,
      reference: result.reference,
      detail: result.detail,
    },
    { status: result.httpStatus }
  );
}
