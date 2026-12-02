import { callAnalyticsRpcContract, rangeArgs } from './client';
import type { AnalyticsOverview, AnalyticsRange, RevenueAnalytics } from './types';

export async function getAnalyticsOverview(range: AnalyticsRange): Promise<AnalyticsOverview> {
  return callAnalyticsRpcContract<AnalyticsOverview>('analytics_overview', rangeArgs(range), 'overview');
}

export async function getAnalyticsRevenue(
  range: AnalyticsRange,
  granularity: 'day' | 'week' | 'month' = 'day',
  groupBy: 'category' | 'payment_method' | 'product' = 'category'
): Promise<RevenueAnalytics> {
  return callAnalyticsRpcContract<RevenueAnalytics>('analytics_revenue', {
    ...rangeArgs(range),
    p_granularity: granularity,
    p_group_by: groupBy,
  }, 'revenue');
}
