import { basicRangeArgs, callAnalyticsRpc, callAnalyticsRpcContract } from './client';
import type { AnalyticsRange, DeliveryAnalytics, UpdateDeliveryStatusInput } from './types';

export async function getAnalyticsDelivery(range: AnalyticsRange): Promise<DeliveryAnalytics> {
  return callAnalyticsRpcContract<DeliveryAnalytics>('analytics_delivery', basicRangeArgs(range), 'delivery');
}

export async function updateDeliveryStatus(
  input: UpdateDeliveryStatusInput
): Promise<Record<string, unknown>> {
  return callAnalyticsRpc<Record<string, unknown>>('update_delivery_status', {
    p_delivery_id: input.deliveryId,
    p_status: input.status,
    p_driver_id: input.driverId ?? null,
    p_note: input.note ?? null,
    p_actor_id: input.actorId,
  });
}
