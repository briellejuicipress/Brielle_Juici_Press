import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { CommerceOrder, CreateOrderInput, CustomerOrderSummary } from './types';

interface OrderRow {
  id: string;
  order_number: string;
  customer_id: string | null;
  contact_name: string;
  contact_email: string | null;
  contact_phone: string;
  subtotal: number | string;
  delivery_fee: number | string;
  discount: number | string;
  total: number | string;
  currency: string | null;
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled';
  payment_status: string;
  delivery_address: string | null;
  delivery_area: string | null;
  delivery_instructions: string | null;
  placed_at: string;
  created_at: string;
  order_items: Array<{
    product_name: string;
    product_slug: string | null;
    quantity: number;
    unit_price: number | string;
  }> | null;
  payments: Array<{
    payment_method: string | null;
    provider: string | null;
    status: string;
    metadata: Record<string, unknown> | null;
  }> | null;
}

const orderSelect = [
  'id',
  'order_number',
  'customer_id',
  'contact_name',
  'contact_email',
  'contact_phone',
  'subtotal',
  'delivery_fee',
  'discount',
  'total',
  'currency',
  'status',
  'payment_status',
  'delivery_address',
  'delivery_area',
  'delivery_instructions',
  'placed_at',
  'created_at',
  'order_items(product_name,product_slug,quantity,unit_price)',
  'payments(payment_method,provider,status,metadata)',
].join(',');

const statusTitles: Record<OrderRow['status'], CommerceOrder['status']> = {
  pending: 'Pending',
  processing: 'Processing',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

const titleStatuses: Record<CommerceOrder['status'], OrderRow['status']> = {
  Pending: 'pending',
  Processing: 'processing',
  Shipped: 'shipped',
  Delivered: 'delivered',
  Cancelled: 'cancelled',
};

const paymentLabels: Record<string, string> = {
  mtn_momo: 'MTN Mobile Money',
  telecel_cash: 'Telecel Cash',
  at_money: 'AT Money',
  card: 'Card',
  cod: 'Cash on Delivery',
  bank_transfer: 'Bank Transfer',
  legacy: 'Legacy',
};

export class OrderError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function client(): SupabaseClient | null {
  return createSupabaseAdminClient() as unknown as SupabaseClient | null;
}

function numberValue(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'Africa/Accra',
  });
}

function formatTime(value: string): string {
  return new Date(value).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Africa/Accra',
  });
}

function imageForSlug(slug: string | null): string | undefined {
  return slug ? `/products/${slug}.png` : undefined;
}

function mapOrder(row: OrderRow): CommerceOrder {
  const payment = row.payments?.[0] ?? null;
  const method = payment?.payment_method ?? 'mtn_momo';
  const quantity = (row.order_items ?? []).reduce((sum, item) => sum + numberValue(item.quantity), 0);

  return {
    id: row.order_number,
    uuid: row.id,
    orderNumber: row.order_number,
    customer: row.contact_name,
    email: row.contact_email ?? '',
    phone: row.contact_phone,
    items: quantity,
    subtotal: numberValue(row.subtotal),
    discount: numberValue(row.discount),
    deliveryFee: numberValue(row.delivery_fee),
    total: numberValue(row.total),
    payment: paymentLabels[method] ?? method,
    paymentMethod: method,
    paymentStatus: payment?.status ?? row.payment_status,
    status: statusTitles[row.status] ?? 'Pending',
    date: formatDate(row.placed_at),
    time: formatTime(row.placed_at),
    createdAt: row.placed_at,
    itemDetails: (row.order_items ?? []).map((item) => ({
      name: item.product_name,
      qty: numberValue(item.quantity),
      price: numberValue(item.unit_price),
      img: imageForSlug(item.product_slug),
    })),
    address: row.delivery_address ?? '',
    area: row.delivery_area ?? '',
    notes: row.delivery_instructions ?? '',
    cardLast4: typeof payment?.metadata?.cardLast4 === 'string' ? payment.metadata.cardLast4 : null,
    customerId: row.customer_id,
  };
}

export async function listOrders(options: {
  search?: string | null;
  status?: CommerceOrder['status'] | null;
  sort?: string | null;
  direction?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
  customerId?: string | null;
} = {}): Promise<{ orders: CommerceOrder[]; total: number; page: number; pageSize: number }> {
  const supabase = client();
  if (!supabase) throw new OrderError('DATABASE_UNAVAILABLE', 'Order database is unavailable', 503);

  const page = Math.max(1, Math.floor(numberValue(options.page, 1)));
  const pageSize = Math.min(100, Math.max(1, Math.floor(numberValue(options.pageSize, 50))));

  const sortColumns: Record<string, string> = {
    id: 'order_number',
    customer: 'contact_name',
    total: 'total',
    status: 'status',
    date: 'placed_at',
    createdAt: 'placed_at',
  };
  const sortColumn = sortColumns[options.sort ?? 'date'] ?? 'placed_at';
  const direction = options.direction === 'asc' ? true : false;

  let query = supabase.from('orders').select(orderSelect, { count: 'exact' });
  if (options.customerId) query = query.eq('customer_id', options.customerId);
  if (options.status && titleStatuses[options.status]) query = query.eq('status', titleStatuses[options.status]);

  const search = options.search?.replace(/[^A-Za-z0-9 _-]/g, '').trim() ?? '';
  if (search) {
    query = query.or(`order_number.ilike.%${search}%,contact_name.ilike.%${search}%,contact_phone.ilike.%${search}%`);
  }

  const { data, error, count } = await query
    .order(sortColumn, { ascending: direction })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (error) throw new OrderError('DATABASE_UNAVAILABLE', 'Unable to load orders', 503);

  return {
    orders: ((data ?? []) as unknown as OrderRow[]).map(mapOrder),
    total: numberValue(count),
    page,
    pageSize,
  };
}

export async function getOrder(idOrNumber: string, customerId?: string | null): Promise<CommerceOrder | null> {
  const supabase = client();
  if (!supabase) throw new OrderError('DATABASE_UNAVAILABLE', 'Order database is unavailable', 503);

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrNumber);
  let query = supabase.from('orders').select(orderSelect);
  query = isUuid ? query.eq('id', idOrNumber) : query.eq('order_number', idOrNumber);
  if (customerId) query = query.eq('customer_id', customerId);

  const { data, error } = await query.maybeSingle();
  if (error) throw new OrderError('DATABASE_UNAVAILABLE', 'Unable to load order', 503);
  return data ? mapOrder(data as unknown as OrderRow) : null;
}

export async function updateOrderStatus(
  idOrNumber: string,
  status: CommerceOrder['status']
): Promise<CommerceOrder | null> {
  const supabase = client();
  if (!supabase) throw new OrderError('DATABASE_UNAVAILABLE', 'Order database is unavailable', 503);

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrNumber);
  let orderNumber = idOrNumber;
  if (isUuid) {
    const resolved = await getOrder(idOrNumber);
    if (!resolved) return null;
    orderNumber = resolved.orderNumber;
  }

  const { error } = await supabase.rpc('update_brielle_order_status', {
    p_order_number: orderNumber,
    p_new_status: titleStatuses[status],
  });

  if (error) {
    if (error.message.includes('transition')) throw new OrderError('INVALID_TRANSITION', 'Invalid order status transition');
    if (error.message.includes('not found')) throw new OrderError('ORDER_NOT_FOUND', 'Order not found', 404);
    throw new OrderError('UPDATE_FAILED', 'Unable to update order', 503);
  }

  return getOrder(orderNumber);
}

export async function getCustomerOrderSummary(customerId: string): Promise<CustomerOrderSummary> {
  const supabase = client();
  if (!supabase) throw new OrderError('DATABASE_UNAVAILABLE', 'Order database is unavailable', 503);

  const { data, error } = await supabase
    .from('orders')
    .select('status')
    .eq('customer_id', customerId);

  if (error) throw new OrderError('DATABASE_UNAVAILABLE', 'Unable to load order counts', 503);

  const summary: CustomerOrderSummary = {
    pending: 0,
    preparing: 0,
    outForDelivery: 0,
    delivered: 0,
    active: 0,
    total: data?.length ?? 0,
  };

  for (const row of (data ?? []) as Array<{ status: OrderRow['status'] }>) {
    if (row.status === 'pending') summary.pending += 1;
    else if (row.status === 'processing') summary.preparing += 1;
    else if (row.status === 'shipped') summary.outForDelivery += 1;
    else if (row.status === 'delivered') summary.delivered += 1;
  }

  summary.active = summary.pending + summary.preparing + summary.outForDelivery;
  return summary;
}

export async function cancelCustomerOrder(
  orderNumber: string,
  customerId: string
): Promise<CommerceOrder | null> {
  const ownedOrder = await getOrder(orderNumber, customerId);
  if (!ownedOrder) throw new OrderError('ORDER_NOT_FOUND', 'Order not found', 404);
  if (ownedOrder.status !== 'Pending' && ownedOrder.status !== 'Processing') {
    throw new OrderError('INVALID_TRANSITION', 'This order can no longer be cancelled');
  }

  return updateOrderStatus(orderNumber, 'Cancelled');
}

export async function createOrder(input: CreateOrderInput): Promise<{
  order: CommerceOrder | null;
  totals: Record<string, number>;
  replayed: boolean;
}> {
  const supabase = client();
  if (!supabase) throw new OrderError('DATABASE_UNAVAILABLE', 'Order database is unavailable', 503);

  const { data, error } = await supabase.rpc('create_brielle_order', {
    p_customer_id: input.customerId,
    p_contact_name: input.customer,
    p_contact_email: input.email,
    p_contact_phone: input.phone,
    p_delivery_address: input.address,
    p_delivery_area: input.area,
    p_delivery_instructions: input.deliveryInstructions,
    p_payment_method: input.paymentProvider,
    p_payment_provider: input.paymentProvider,
    p_card_last4: input.cardLast4,
    p_coupon_code: input.couponCode,
    p_items: input.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    p_idempotency_key: input.idempotencyKey,
    p_request_hash: input.requestHash,
  });

  if (error) {
    const message = error.message ?? '';
    if (message.includes('Idempotency')) throw new OrderError('IDEMPOTENCY_CONFLICT', message, 409);
    if (message.includes('Duplicate order')) throw new OrderError('DUPLICATE_ORDER', message, 409);
    if (message.includes('Insufficient stock')) throw new OrderError('INSUFFICIENT_STOCK', message);
    if (message.includes('unavailable')) throw new OrderError('PRODUCT_UNAVAILABLE', message);
    if (message.includes('coupon') || message.includes('Coupon')) throw new OrderError('INVALID_COUPON', message);
    if (message.includes('quantity')) throw new OrderError('INVALID_QUANTITY', message);
    throw new OrderError('ORDER_FAILED', 'Unable to create order', 503);
  }

  const result = (data ?? {}) as Record<string, unknown>;
  const orderNumber = String(result.orderNumber ?? '');

  return {
    order: orderNumber ? await getOrder(orderNumber, input.customerId) : null,
    totals: {
      subtotal: numberValue(result.subtotal),
      discount: numberValue(result.discount),
      deliveryFee: numberValue(result.deliveryFee),
      total: numberValue(result.total),
    },
    replayed: Boolean(result.replayed),
  };
}
