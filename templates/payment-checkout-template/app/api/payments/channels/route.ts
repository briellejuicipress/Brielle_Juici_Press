import { NextResponse } from 'next/server';
import { describeMtnMoMoChannelStatus } from '@/lib/payments/mtn-momo-config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const status = describeMtnMoMoChannelStatus();
  return NextResponse.json({
    success: true,
    provider: 'mtn_momo',
    mode: status.mode,
    targetEnvironment: status.targetEnvironment,
    currency: status.currency,
    configured: status.configured,
    mobileMoney: status.configured,
    cashOnDelivery: true,
    note: status.note,
  });
}
