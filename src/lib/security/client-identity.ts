import { createHash } from 'node:crypto';

export interface RequestLike {
  headers: {
    get(name: string): string | null;
  };
}

function sanitize(value: string): string {
  return value.replace(/[^A-Za-z0-9._:~-]/g, '').slice(0, 200) || 'unknown';
}

function firstHeaderValue(value: string | null): string | null {
  if (!value) return null;
  const parts = value.split(',').map((part) => part.trim()).filter(Boolean);
  return parts[0] ?? null;
}

export function clientIdentifier(request: RequestLike): string {
  const trustedHeader = process.env.RATE_LIMIT_TRUSTED_HEADER?.trim();
  if (trustedHeader) {
    const value = firstHeaderValue(request.headers.get(trustedHeader));
    if (value) return sanitize(`ip:${value}`);
  }

  if (process.env.RATE_LIMIT_TRUST_PROXY === 'true') {
    const forwarded = firstHeaderValue(request.headers.get('x-forwarded-for'));
    const realIp = request.headers.get('x-real-ip')?.trim();
    const value = forwarded || realIp;
    if (value) return sanitize(`ip:${value}`);
  }

  const authorization = request.headers.get('authorization');
  if (authorization) {
    const hash = createHash('sha256').update(authorization).digest('hex').slice(0, 32);
    return `token:${hash}`;
  }

  return 'anonymous';
}
