import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnalyticsRange,
  getAccraDateKey,
  previousRange,
  startOfAccraDay,
} from '../src/lib/analytics/date-ranges.ts';
import {
  evaluateScorecard,
  METRIC_DEFINITIONS,
  percentageChange,
  safeDivide,
} from '../src/lib/analytics/metrics.ts';

const DAY_MS = 86_400_000;

test('getAccraDateKey maps the instant before UTC midnight to the Accra previous day', () => {
  assert.equal(getAccraDateKey('2026-11-22T23:59:59.999Z'), '2026-11-22');
  assert.equal(getAccraDateKey('2026-11-23T00:00:00.000Z'), '2026-11-23');
  assert.equal(getAccraDateKey('2026-01-01T12:00:00Z'), '2026-01-01');
  assert.throws(() => getAccraDateKey('not-a-date'), /Invalid analytics date/);
});

test('startOfAccraDay returns UTC midnight for the Accra calendar day', () => {
  assert.equal(startOfAccraDay('2026-11-23T14:37:12.500Z').toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(startOfAccraDay('2026-11-22T23:30:00Z').toISOString(), '2026-11-22T00:00:00.000Z');
  assert.equal(startOfAccraDay('2026-12-31T23:59:59Z').toISOString(), '2026-12-31T00:00:00.000Z');
});

test('today range ends now and its previous window is the immediately preceding equal duration', () => {
  const now = new Date('2026-11-23T14:00:00.000Z');
  const range = buildAnalyticsRange({ preset: 'today', now });

  assert.equal(range.preset, 'today');
  assert.equal(range.timezone, 'Africa/Accra');
  assert.equal(range.from.toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(range.to.toISOString(), '2026-11-23T14:00:00.000Z');
  assert.equal(range.previousTo.toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(range.previousFrom.toISOString(), '2026-11-22T10:00:00.000Z');
});

test('today comparison window is clamped to one day', () => {
  const now = new Date('2026-11-23T00:30:00.000Z');
  const range = buildAnalyticsRange({ preset: 'today', now });

  assert.equal(range.from.toISOString(), '2026-11-23T00:00:00.000Z');
  assert.equal(range.previousFrom.toISOString(), '2026-11-22T23:30:00.000Z');
  assert.equal(range.previousTo.toISOString(), '2026-11-23T00:00:00.000Z');
});

test('day presets include the requested number of Accra calendar days ending now', () => {
  const now = new Date('2026-11-23T09:45:00.000Z');
  const seven = buildAnalyticsRange({ preset: '7d', now });
  const thirty = buildAnalyticsRange({ preset: '30d', now });
  const ninety = buildAnalyticsRange({ preset: '90d', now });

  assert.equal(seven.from.toISOString(), '2026-11-17T00:00:00.000Z');
  assert.equal(thirty.from.toISOString(), '2026-10-25T00:00:00.000Z');
  assert.equal(ninety.from.toISOString(), '2026-08-26T00:00:00.000Z');

  for (const [preset, range, expectedDays] of [
    ['7d', seven, 7],
    ['30d', thirty, 30],
    ['90d', ninety, 90],
  ] as const) {
    assert.equal(range.to.getTime(), now.getTime());
    const keys = new Set<string>();
    for (let time = range.from.getTime(); time <= range.to.getTime(); time += DAY_MS) {
      keys.add(getAccraDateKey(new Date(time)));
    }
    assert.equal(keys.size, expectedDays, `${preset} calendar days`);
  }
});

test('all preset starts at 2000-01-01 and buildAnalyticsRange defaults to 30d', () => {
  const now = new Date('2026-11-23T06:00:00.000Z');
  const all = buildAnalyticsRange({ preset: 'all', now });
  assert.equal(all.from.toISOString(), '2000-01-01T00:00:00.000Z');
  assert.equal(all.to.getTime(), now.getTime());

  const fallback = buildAnalyticsRange({ now });
  assert.equal(fallback.preset, '30d');
  assert.equal(fallback.from.toISOString(), '2026-10-25T00:00:00.000Z');
});

test('custom ranges require both dates, valid ordering and at most 366 days', () => {
  const now = new Date('2026-11-23T06:00:00.000Z');

  assert.throws(
    () => buildAnalyticsRange({ preset: 'custom', from: '2026-01-01T00:00:00Z', now }),
    /require both from and to/
  );
  assert.throws(
    () => buildAnalyticsRange({ preset: 'custom', to: '2026-01-01T00:00:00Z', now }),
    /require both from and to/
  );
  assert.throws(
    () =>
      buildAnalyticsRange({
        preset: 'custom',
        from: '2026-02-02T00:00:00Z',
        to: '2026-02-01T00:00:00Z',
        now,
      }),
    /on or before/
  );
  assert.throws(
    () =>
      buildAnalyticsRange({
        preset: 'custom',
        from: '2025-01-01T00:00:00Z',
        to: '2026-01-03T00:00:00Z',
        now,
      }),
    /366 days/
  );

  const exact = buildAnalyticsRange({
    preset: 'custom',
    from: '2025-01-01T00:00:00Z',
    to: '2026-01-02T00:00:00Z',
    now,
  });
  assert.equal(exact.preset, 'custom');
  assert.equal(exact.from.toISOString(), '2025-01-01T00:00:00.000Z');
  assert.equal(exact.to.toISOString(), '2026-01-02T00:00:00.000Z');
});

test('previousRange returns the equal-length window immediately before a range', () => {
  const previous = previousRange({
    from: new Date('2026-11-01T00:00:00.000Z'),
    to: new Date('2026-11-11T00:00:00.000Z'),
    preset: '30d',
    timezone: 'Africa/Accra',
  });

  assert.equal(previous.previousFrom.toISOString(), '2026-10-22T00:00:00.000Z');
  assert.equal(previous.previousTo.toISOString(), '2026-11-01T00:00:00.000Z');
});

test('safeDivide guards zero, non-finite and invalid inputs', () => {
  assert.equal(safeDivide(10, 4), 2.5);
  assert.equal(safeDivide(-10, 4), -2.5);
  assert.equal(safeDivide(10, 0), 0);
  assert.equal(safeDivide(10, 0, 7), 7);
  assert.equal(safeDivide(Number.NaN, 2), 0);
  assert.equal(safeDivide(1, Number.POSITIVE_INFINITY), 0);
  assert.equal(safeDivide(Number.POSITIVE_INFINITY, 1, -1), -1);
});

test('percentageChange handles growth, decline and zero baselines', () => {
  assert.equal(percentageChange(120, 100), 20);
  assert.equal(percentageChange(80, 100), -20);
  assert.equal(percentageChange(0, 0), 0);
  assert.equal(percentageChange(50, 0), 100);
  assert.equal(percentageChange(-50, 0), -100);
  assert.equal(percentageChange(0, 50), -100);
  assert.equal(percentageChange(50, -50), 200);
  assert.equal(percentageChange(Number.NaN, 100), 0);
  assert.equal(percentageChange(100, Number.NaN), 0);
});

test('higher-is-better scorecard status uses exact 0.8, 1.0 and 1.1 thresholds', () => {
  assert.deepEqual(evaluateScorecard({ actual: 110, target: 100 }), {
    progress: 100,
    status: 'Exceeding Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: 100, target: 100 }), {
    progress: 100,
    status: 'On Track',
  });
  assert.deepEqual(evaluateScorecard({ actual: 80, target: 100 }), {
    progress: 80,
    status: 'Needs Attention',
  });
  assert.equal(evaluateScorecard({ actual: 79.99, target: 100 }).status, 'Below Target');
  assert.equal(evaluateScorecard({ actual: 109.99, target: 100 }).status, 'On Track');
  assert.equal(evaluateScorecard({ actual: 250, target: 100 }).progress, 100);
});

test('lower-is-better scorecard status uses inverted thresholds', () => {
  assert.deepEqual(evaluateScorecard({ actual: 80, target: 100, lowerIsBetter: true }), {
    progress: 100,
    status: 'Exceeding Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: 100, target: 100, lowerIsBetter: true }), {
    progress: 100,
    status: 'On Track',
  });
  const needsAttention = evaluateScorecard({ actual: 120, target: 100, lowerIsBetter: true });
  assert.equal(needsAttention.status, 'Needs Attention');
  assert.ok(Math.abs(needsAttention.progress - 83.33333333333333) < 1e-9);
  assert.equal(evaluateScorecard({ actual: 120.01, target: 100, lowerIsBetter: true }).status, 'Below Target');
  assert.deepEqual(evaluateScorecard({ actual: 0, target: 100, lowerIsBetter: true }), {
    progress: 100,
    status: 'Exceeding Target',
  });
});

test('zero targets, negative values and non-finite values resolve predictably', () => {
  assert.deepEqual(evaluateScorecard({ actual: 0, target: 0 }), { progress: 100, status: 'On Track' });
  assert.deepEqual(evaluateScorecard({ actual: 50, target: 0 }), { progress: 0, status: 'Exceeding Target' });
  assert.deepEqual(evaluateScorecard({ actual: 50, target: 0, lowerIsBetter: true }), {
    progress: 0,
    status: 'Below Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: -50, target: 0 }), {
    progress: 100,
    status: 'Below Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: -50, target: 0, lowerIsBetter: true }), {
    progress: 100,
    status: 'Exceeding Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: -10, target: 100 }), { progress: 0, status: 'Below Target' });
  assert.deepEqual(evaluateScorecard({ actual: -10, target: 100, lowerIsBetter: true }), {
    progress: 100,
    status: 'Exceeding Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: Number.NaN, target: 100 }), {
    progress: 0,
    status: 'Below Target',
  });
  assert.deepEqual(evaluateScorecard({ actual: 50, target: Number.POSITIVE_INFINITY }), {
    progress: 0,
    status: 'Below Target',
  });
});

test('METRIC_DEFINITIONS cover all required metrics with complete metadata', () => {
  assert.deepEqual(
    METRIC_DEFINITIONS.map((metric) => metric.key),
    [
      'gross_sales',
      'net_sales',
      'total_orders',
      'average_order_value',
      'repeat_purchase_rate',
      'delivery_success_rate',
      'payment_collection_rate',
    ]
  );

  for (const metric of METRIC_DEFINITIONS) {
    assert.equal(typeof metric.label, 'string');
    assert.ok(metric.label.length > 0);
    assert.equal(typeof metric.formula, 'string');
    assert.ok(metric.formula.length > 0);
    assert.equal(typeof metric.source, 'string');
    assert.ok(metric.source.length > 0);
    assert.equal(typeof metric.description, 'string');
    assert.ok(metric.description.length > 0);
    assert.ok(Number.isFinite(metric.defaultTarget));
    assert.equal(typeof metric.lowerIsBetter, 'boolean');
  }

  const byKey = Object.fromEntries(METRIC_DEFINITIONS.map((metric) => [metric.key, metric]));
  assert.equal(byKey.gross_sales.unit, 'currency');
  assert.equal(byKey.total_orders.unit, 'number');
  assert.equal(byKey.repeat_purchase_rate.unit, 'percent');
  assert.equal(byKey.delivery_success_rate.unit, 'percent');
  assert.equal(byKey.payment_collection_rate.unit, 'percent');
  assert.equal(byKey.gross_sales.lowerIsBetter, false);
});
