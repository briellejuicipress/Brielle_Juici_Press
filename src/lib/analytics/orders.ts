import { basicRangeArgs, callAnalyticsRpcContract } from './client';
import type { AnalyticsRange, OrdersAnalytics } from './types';

export async function getAnalyticsOrders(range: AnalyticsRange): Promise<OrdersAnalytics> {
  return callAnalyticsRpcContract<OrdersAnalytics>('analytics_orders', basicRangeArgs(range), 'orders');
}
