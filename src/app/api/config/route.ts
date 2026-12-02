import { NextResponse } from 'next/server';
import { getCommerceConfig } from '@/lib/commerce/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const config = await getCommerceConfig();
  if (!config) return NextResponse.json({ error: 'Commerce configuration is unavailable' }, { status: 503 });
  return NextResponse.json({ config });
}
