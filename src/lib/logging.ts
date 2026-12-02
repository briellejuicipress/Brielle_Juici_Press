import 'server-only';
import * as Sentry from '@sentry/nextjs';
import { scrubSentryString, scrubSentryValue } from '@/lib/sentry/config-helpers';

export interface LogContext {
  requestId?: string | null;
  scope?: string | null;
  code?: string | null;
  status?: number | null;
  [key: string]: string | number | boolean | null | undefined;
}

function serialize(value: unknown): {
  name: string;
  message: string;
  code: string | null;
  status: number | null;
} {
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return {
      name: typeof record.name === 'string' ? scrubSentryString(record.name) : 'Error',
      message: typeof record.message === 'string' ? scrubSentryString(record.message) : 'Unknown error',
      code: typeof record.code === 'string' ? scrubSentryString(record.code) : null,
      status: typeof record.status === 'number' ? record.status : null,
    };
  }
  return {
    name: 'Error',
    message: typeof value === 'string' ? scrubSentryString(value) : 'Unknown error',
    code: null,
    status: null,
  };
}

function sentryLogsEnabled(): boolean {
  return Boolean(process.env.SENTRY_DSN ?? process.env.NEXT_PUBLIC_SENTRY_DSN);
}

function buildSentryAttributes(
  context: Record<string, unknown>,
  details?: ReturnType<typeof serialize>
): Record<string, string | number | boolean> {
  const attributes: Record<string, string | number | boolean> = {};

  for (const [key, value] of Object.entries(context)) {
    if (value === null || value === undefined) continue;
    const snakeKey = key === 'requestId' ? 'request_id' : key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      attributes[snakeKey] = value;
    }
  }

  if (details) {
    attributes.error_name = details.name;
    attributes.error_message = details.message;
    if (details.code) attributes.error_code = details.code;
    if (details.status !== null) attributes.error_status = details.status;
  }

  return attributes;
}

export function logError(message: string, error: unknown, context: LogContext = {}): void {
  const safeMessage = scrubSentryString(message);
  const details = serialize(error);
  const safeContext = scrubSentryValue(context);
  const payload = {
    level: 'error',
    message: safeMessage,
    timestamp: new Date().toISOString(),
    ...safeContext,
    error: details,
    ...(process.env.NODE_ENV !== 'production' && error instanceof Error && error.stack
      ? { stack: scrubSentryString(error.stack) }
      : {}),
  };
  console.error(JSON.stringify(payload));

  if (sentryLogsEnabled()) {
    try {
      Sentry.logger.error(safeMessage, buildSentryAttributes(safeContext, details));
    } catch {
      // Never allow telemetry failures to break request handling.
    }
  }
}

export function logWarn(message: string, context: LogContext = {}): void {
  const safeMessage = scrubSentryString(message);
  const safeContext = scrubSentryValue(context);
  console.warn(
    JSON.stringify({
      level: 'warn',
      message: safeMessage,
      timestamp: new Date().toISOString(),
      ...safeContext,
    })
  );

  if (sentryLogsEnabled()) {
    try {
      Sentry.logger.warn(safeMessage, buildSentryAttributes(safeContext));
    } catch {
      // Never allow telemetry failures to break request handling.
    }
  }
}

export function logInfo(message: string, context: LogContext = {}): void {
  const safeMessage = scrubSentryString(message);
  const safeContext = scrubSentryValue(context);
  console.log(
    JSON.stringify({
      level: 'info',
      message: safeMessage,
      timestamp: new Date().toISOString(),
      ...safeContext,
    })
  );

  if (sentryLogsEnabled()) {
    try {
      Sentry.logger.info(safeMessage, buildSentryAttributes(safeContext));
    } catch {
      // Never allow telemetry failures to break request handling.
    }
  }
}
