import { NextResponse } from 'next/server';
import { getPaystackEnvironment } from '@/lib/payments/paystack';
import { PAYSTACK_MOBILE_MONEY_PROVIDERS } from '@/lib/payments/payment-types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const environment = getPaystackEnvironment();
    return NextResponse.json({
      success: true,
      mode: environment.mode,
      currency: 'GHS',
      card: true,
      mobileMoney: environment.mobileMoneyEnabled,
      providers: environment.mobileMoneyEnabled ? PAYSTACK_MOBILE_MONEY_PROVIDERS : {},
      note:
        environment.mode === 'test'
          ? 'Paystack test mode: no real money will be charged.'
          : 'Paystack live mode: real payments are enabled.',
    });
  } catch {
    return NextResponse.json({
      success: false,
      mode: 'test',
      currency: 'GHS',
      card: false,
      mobileMoney: false,
      providers: {},
      code: 'PAYMENTS_NOT_CONFIGURED',
      note: 'Online payments are not configured yet.',
    });
  }
}
