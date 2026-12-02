import type { AnalyticsPreset, AnalyticsRange } from './types';

const ACCRA_TIMEZONE = 'Africa/Accra';
const DAY_MS = 86_400_000;
const MAX_CUSTOM_DAYS = 366;
const ALL_TIME_START = '2000-01-01T00:00:00.000Z';

const dateKeyFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: ACCRA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toDate(value: Date | string): Date {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    throw new Error(`Invalid analytics date: ${String(value)}`);
  }
  return date;
}

export function getAccraDateKey(date: Date | string): string {
  const parts = dateKeyFormatter.formatToParts(toDate(date));
  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }
  return `${values.year}-${values.month}-${values.day}`;
}

export function startOfAccraDay(date: Date | string): Date {
  return new Date(`${getAccraDateKey(date)}T00:00:00.000Z`);
}

export function previousRange(
  range: Omit<AnalyticsRange, 'previousFrom' | 'previousTo'>
): Pick<AnalyticsRange, 'previousFrom' | 'previousTo'> {
  const duration = Math.max(0, range.to.getTime() - range.from.getTime());
  const elapsed = range.preset === 'today' ? Math.min(duration, DAY_MS) : duration;
  return {
    previousFrom: new Date(range.from.getTime() - elapsed),
    previousTo: new Date(range.from.getTime()),
  };
}

export function buildAnalyticsRange(input: {
  preset?: AnalyticsPreset;
  from?: string;
  to?: string;
  now?: Date;
}): AnalyticsRange {
  const now = input.now ? toDate(input.now) : new Date();
  const preset = input.preset ?? '30d';
  let from: Date;
  let to: Date;

  if (preset === 'custom') {
    if (!input.from || !input.to) {
      throw new Error('Custom analytics ranges require both from and to dates.');
    }
    from = toDate(input.from);
    to = toDate(input.to);
    if (from.getTime() > to.getTime()) {
      throw new Error('Custom analytics range start must be on or before its end.');
    }
    if (to.getTime() - from.getTime() > MAX_CUSTOM_DAYS * DAY_MS) {
      throw new Error(`Custom analytics ranges cannot exceed ${MAX_CUSTOM_DAYS} days.`);
    }
  } else if (preset === 'today') {
    from = startOfAccraDay(now);
    to = now;
  } else if (preset === 'all') {
    from = new Date(ALL_TIME_START);
    to = now;
  } else if (preset === '7d' || preset === '30d' || preset === '90d') {
    const days = preset === '7d' ? 7 : preset === '30d' ? 30 : 90;
    from = startOfAccraDay(new Date(now.getTime() - (days - 1) * DAY_MS));
    to = now;
  } else {
    throw new Error(`Unsupported analytics preset: ${String(preset)}`);
  }

  const base: Omit<AnalyticsRange, 'previousFrom' | 'previousTo'> = {
    from,
    to,
    preset,
    timezone: ACCRA_TIMEZONE,
  };

  return { ...base, ...previousRange(base) };
}
