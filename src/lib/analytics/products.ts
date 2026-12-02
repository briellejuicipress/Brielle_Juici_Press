import { basicRangeArgs, callAnalyticsRpcContract } from './client';
import type { AnalyticsRange, ProductsAnalytics } from './types';

export async function getAnalyticsProducts(range: AnalyticsRange, limit = 100): Promise<ProductsAnalytics> {
  return callAnalyticsRpcContract<ProductsAnalytics>('analytics_products', {
    ...basicRangeArgs(range),
    p_limit: limit,
  }, 'products');
}
