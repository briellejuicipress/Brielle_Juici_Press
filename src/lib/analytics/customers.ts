import { basicRangeArgs, callAnalyticsRpcContract } from './client';
import type { AnalyticsRange, CustomersAnalytics } from './types';

export async function getAnalyticsCustomers(
  range: AnalyticsRange,
  limit = 20,
  offset = 0
): Promise<CustomersAnalytics> {
  return callAnalyticsRpcContract<CustomersAnalytics>('analytics_customers', {
    ...basicRangeArgs(range),
    p_limit: limit,
    p_offset: offset,
  }, 'customers');
}
