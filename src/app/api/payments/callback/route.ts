import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext } from '@/lib/auth/get-current-user';
import { getPaymentByReference } from '@/lib/payments/payment-store';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const reference = new URL(request.url).searchParams.get('reference') ?? '';
  const safeReference = /^[A-Za-z0-9._=-]{6,100}$/.test(reference) ? reference : '';

  const auth = await getAuthorizationContext();
  if (!auth) {
    const login = new URL('/account', request.url);
    login.searchParams.set('error', 'auth_required');
    login.searchParams.set('next', safeReference ? `/orders?payment=returned&reference=${safeReference}` : '/orders');
    return NextResponse.redirect(login);
  }

  if (!safeReference) {
    return NextResponse.redirect(new URL('/orders?payment=invalid_reference', request.url));
  }

  const payment = await getPaymentByReference(safeReference);
  if (!payment || (payment.customerId !== auth.user.id && payment.customerId !== null)) {
    return NextResponse.redirect(new URL('/orders?payment=unknown_reference', request.url));
  }

  const destination = new URL(`/checkout/confirmation/${encodeURIComponent(payment.orderNumber)}`, request.url);
  destination.searchParams.set('reference', safeReference);
  destination.searchParams.set('returned', 'true');
  return NextResponse.redirect(destination);
}
