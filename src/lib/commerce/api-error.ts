import { NextResponse } from 'next/server';

interface CommerceFailure {
  code?: string;
  message?: string;
  status?: number;
}

export function commerceError(error: unknown): NextResponse {
  const failure = error as CommerceFailure;
  const knownMessages = new Set([
    'Product database is unavailable',
    'Campaign database is unavailable',
    'Order database is unavailable',
    'Commerce database is unavailable',
  ]);

  const message = failure?.message ?? 'Unable to complete request';
  const status = failure?.status ?? (knownMessages.has(message) ? 503 : 400);

  return NextResponse.json(
    {
      error: knownMessages.has(message) ? 'Service temporarily unavailable' : message,
      code: failure?.code ?? 'COMMERCE_ERROR',
    },
    { status }
  );
}
