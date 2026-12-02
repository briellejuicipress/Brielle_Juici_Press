import { NextResponse } from 'next/server';
import { logError } from '@/lib/logging';
import { PaymentError } from './payment-store.ts';
import { PaystackError } from './paystack.ts';

export function paymentApiError(error: unknown): NextResponse {
  if (error instanceof PaymentError || error instanceof PaystackError) {
    return NextResponse.json(
      { error: error.message, code: error.code },
      { status: error.status }
    );
  }

  logError('Payment API failure', error, { scope: 'payments.api' });
  return NextResponse.json({ error: 'Unable to complete payment request', code: 'PAYMENT_ERROR' }, { status: 500 });
}
