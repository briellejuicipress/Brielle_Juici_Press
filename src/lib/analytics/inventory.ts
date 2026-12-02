import { callAnalyticsRpc, callAnalyticsRpcContract } from './client';
import type { AdjustInventoryStockInput, InventoryAnalytics } from './types';

export async function getAnalyticsInventory(limit = 100, offset = 0): Promise<InventoryAnalytics> {
  return callAnalyticsRpcContract<InventoryAnalytics>('analytics_inventory', {
    p_limit: limit,
    p_offset: offset,
  }, 'inventory');
}

export async function adjustInventoryStock(input: AdjustInventoryStockInput): Promise<string> {
  const id = await callAnalyticsRpc<unknown>('adjust_inventory_stock', {
    p_product_id: input.productId,
    p_movement_type: input.movementType,
    p_quantity: input.quantity,
    p_reason: input.reason,
    p_reference_order_id: input.referenceOrderId ?? null,
    p_actor_id: input.actorId,
  });
  if (typeof id !== 'string' || id.length === 0) {
    throw new Error('adjust_inventory_stock did not return a movement id.');
  }
  return id;
}
