import type { NextRequest, NextResponse } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clientIdentifier } from './client-identity.ts';
import { getServiceRoleKey, getSupabaseEnvironment } from '../supabase/config.ts';

export { clientIdentifier } from './client-identity.ts';

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfter: number;
  resetAt: number;
}

export interface RateLimitCounter {
  count: number;
  resetAt: number;
}

interface RateLimitEvaluation {
  decision: RateLimitDecision;
  counter: RateLimitCounter;
}

const RATE_LIMIT_RPC = 'consume_rate_limit';
const localCounters = new Map<string, RateLimitCounter>();

let cachedClient: SupabaseClient | null = null;
let cachedUrl = '';
let cachedServiceKey = '';

export function rateLimitKey(scope: string, identity: string): string {
  return `${scope}:${identity}`;
}

export function evaluateRateLimit(
  counter: RateLimitCounter | null,
  limit: number,
  windowMs: number,
  now: number
): RateLimitEvaluation {
  const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;
  const safeWindowMs = Number.isFinite(windowMs) && windowMs > 0 ? Math.floor(windowMs) : 1;
  const active = counter && counter.resetAt > now
    ? counter
    : { count: 0, resetAt: (Math.floor(now / safeWindowMs) + 1) * safeWindowMs };
  const count = active.count + 1;
  const allowed = safeLimit > 0 && count <= safeLimit;
  const remaining = Math.max(0, safeLimit - count);
  const retryAfter = allowed ? 0 : Math.max(1, Math.ceil((active.resetAt - now) / 1000));

  return {
    decision: { allowed, limit: safeLimit, remaining, retryAfter, resetAt: active.resetAt },
    counter: { count, resetAt: active.resetAt },
  };
}

function unavailableDecision(limit: number): RateLimitDecision {
  return {
    allowed: false,
    limit: Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0,
    remaining: 0,
    retryAfter: 1,
    resetAt: Date.now() + 1_000,
  };
}

function parseRpcDecision(value: unknown, limit: number, windowMs: number): RateLimitDecision {
  if (!value || typeof value !== 'object') throw new Error('Invalid rate limit RPC response');

  const record = value as Record<string, unknown>;
  if (
    typeof record.allowed !== 'boolean' ||
    typeof record.remaining !== 'number' ||
    typeof record.retryAfter !== 'number'
  ) {
    throw new Error('Invalid rate limit RPC response');
  }

  const parsedLimit = typeof record.limit === 'number' ? record.limit : limit;
  const parsedResetAt = typeof record.resetAt === 'number' ? record.resetAt : Date.now() + Math.max(1, windowMs);
  if (
    !Number.isFinite(parsedLimit) ||
    !Number.isFinite(record.remaining) ||
    !Number.isFinite(record.retryAfter) ||
    !Number.isFinite(parsedResetAt)
  ) {
    throw new Error('Invalid rate limit RPC response');
  }

  return {
    allowed: record.allowed,
    limit: Math.max(0, Math.floor(parsedLimit)),
    remaining: Math.max(0, Math.floor(record.remaining)),
    retryAfter: Math.max(0, Math.ceil(record.retryAfter)),
    resetAt: parsedResetAt,
  };
}

function rateLimitResponse(decision: RateLimitDecision, status: 429 | 503): NextResponse {
  const reset = String(Math.ceil(decision.resetAt / 1000));
  const retryAfter = String(Math.max(1, decision.retryAfter));
  const limit = String(decision.limit);
  const remaining = String(decision.remaining);

  return Response.json(
    { error: status === 503 ? 'Rate limit service unavailable' : 'Too many requests' },
    {
      status,
      headers: {
        'Retry-After': retryAfter,
        'x-rate-limit-limit': limit,
        'x-rate-limit-remaining': remaining,
        'x-rate-limit-reset': reset,
        'x-ratelimit-limit': limit,
        'x-ratelimit-remaining': remaining,
        'x-ratelimit-reset': reset,
      },
    }
  ) as unknown as NextResponse;
}

function getAdminClient(url: string, serviceRoleKey: string): SupabaseClient {
  if (!cachedClient || cachedUrl !== url || cachedServiceKey !== serviceRoleKey) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedUrl = url;
    cachedServiceKey = serviceRoleKey;
  }

  return cachedClient;
}

function pruneLocalCounters(now: number): void {
  if (localCounters.size <= 10_000) return;
  for (const [key, counter] of localCounters) {
    if (counter.resetAt <= now) localCounters.delete(key);
  }
}

export async function rateLimit(
  request: NextRequest,
  scope: string,
  limit: number,
  windowMs: number
): Promise<NextResponse | null> {
  const key = rateLimitKey(scope, clientIdentifier(request));
  const environment = getSupabaseEnvironment();

  if (environment.isConfigured) {
    const serviceRoleKey = getServiceRoleKey();
    if (serviceRoleKey) {
      try {
        const client = getAdminClient(environment.url, serviceRoleKey);
        const { data, error } = await client.rpc(RATE_LIMIT_RPC, {
          p_key: key,
          p_limit: limit,
          p_window_ms: windowMs,
        });
        if (error) throw error;

        const decision = parseRpcDecision(data, limit, windowMs);
        return decision.allowed ? null : rateLimitResponse(decision, 429);
      } catch {
        return rateLimitResponse(unavailableDecision(limit), 503);
      }
    }

    return rateLimitResponse(unavailableDecision(limit), 503);
  }

  if (process.env.NODE_ENV === 'production') {
    return rateLimitResponse(unavailableDecision(limit), 503);
  }

  const now = Date.now();
  const evaluation = evaluateRateLimit(localCounters.get(key) ?? null, limit, windowMs, now);
  localCounters.set(key, evaluation.counter);
  pruneLocalCounters(now);

  return evaluation.decision.allowed ? null : rateLimitResponse(evaluation.decision, 429);
}
