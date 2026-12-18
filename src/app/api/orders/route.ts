import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { authorizeApi } from '@/lib/api-auth';
import { hasPermission } from '@/lib/auth/permissions';
import { rateLimit } from '@/lib/security/rate-limit';
import {
  createManualOrder,
  createOrder,
  deleteOrders,
  getOrder,
  listOrders,
  OrderError,
  updateOrderDetails,
  updateOrderStatus,
} from '@/lib/commerce/orders';
import { calculatePricing } from '@/lib/commerce/pricing';
import { commerceError } from '@/lib/commerce/api-error';
import {
  createCommerceOrderSchema,
  createManualOrderSchema,
  deleteOrdersBatchSchema,
  updateOrderDetailsSchema,
} from '@/lib/commerce/schemas';
import { recordSecurityAudit } from '@/lib/security/server-audit';
import type { CommerceOrder } from '@/lib/commerce/types';

export const dynamic = 'force-dynamic';

const updateOrderSchema = z.object({
  orderId: z.string().trim().min(1).max(100),
  status: z.enum(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
});

const listQuerySchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  mine: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).optional(),
  sort: z.enum(['id', 'customer', 'total', 'status', 'date']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().positive().max(10000).optional(),
  pageSize: z.coerce.number().int().positive().max(100).optional(),
});

function orderError(error: unknown): NextResponse {
  if (error instanceof OrderError) {
    return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
  }
  return commerceError(error);
}

function notifications(order: CommerceOrder) {
  const smsMessage = `BRIELLE JUICI PRESS: Hello ${order.customer.split(' ')[0]}! Order #${order.orderNumber} (GH₵ ${order.total.toFixed(2)}) is confirmed. We are cold-pressing your juices now.`;

  const itemsSummary = order.itemDetails
    .map((item) => `• ${item.qty}x ${item.name} (GH₵ ${item.price.toFixed(2)})`)
    .join('\n');

  const whatsappMessage = `*BRIELLE JUICI PRESS - Order Confirmation*\n\nOrder ID: *#${order.orderNumber}*\nCustomer: ${order.customer} (${order.phone})\nDelivery Address: ${order.address}, ${order.area}\n\n*Juices Ordered:*\n${itemsSummary}\n\n*Total Amount:* GH₵ ${order.total.toFixed(2)}\nPayment: ${order.payment}\nStatus: *${order.status}*\n\nYour fresh juices are currently being cold-pressed and packed in our chilled cold chain. Call us on +233 24 567 8901 for priority delivery updates!`;

  const whatsappUrl = `https://wa.me/${order.phone.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(whatsappMessage)}`;
  return { smsMessage, whatsappMessage, whatsappUrl };
}

export async function GET(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:read', 60, 60_000);
  if (limited) return limited;

  try {
    const parsed = listQuerySchema.safeParse(Object.fromEntries(new URL(request.url).searchParams));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid order query' }, { status: 400 });

    if (parsed.data.id) {
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(parsed.data.id)) {
        return NextResponse.json({ error: 'Invalid order id' }, { status: 400 });
      }

      const auth = await authorizeApi();
      if (!auth.ok) return auth.response;

      const order = hasPermission(auth.context.roles, 'orders.read')
        ? await getOrder(parsed.data.id)
        : await getOrder(parsed.data.id, auth.userId);

      if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      return NextResponse.json({ order });
    }

    const customerOnly = parsed.data.mine === 'true';
    const auth = await authorizeApi(customerOnly ? undefined : { permission: 'orders.read' });
    if (!auth.ok) return auth.response;

    const result = await listOrders({
      customerId: customerOnly ? auth.userId : null,
      search: parsed.data.search,
      status: parsed.data.status,
      sort: parsed.data.sort,
      direction: parsed.data.direction,
      page: parsed.data.page,
      pageSize: parsed.data.pageSize,
    });

    return NextResponse.json(result);
  } catch (error) {
    return orderError(error);
  }
}

export async function POST(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:create', 20, 60_000);
  if (limited) return limited;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid order details' }, { status: 400 });
    }

    if (
      rawBody &&
      typeof rawBody === 'object' &&
      !Array.isArray(rawBody) &&
      (rawBody as Record<string, unknown>).manual === true
    ) {
      const auth = await authorizeApi({
        permission: 'orders.update',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!auth.ok) return auth.response;

      const parsedManual = createManualOrderSchema.safeParse(rawBody);
      if (!parsedManual.success) {
        const issue = parsedManual.error.issues[0]?.message || 'Invalid manual order details';
        return NextResponse.json({ error: issue }, { status: 400 });
      }

      const created = await createManualOrder({
        ...parsedManual.data,
        actorId: auth.userId,
      });
      if (!created.order) {
        return NextResponse.json({ error: 'Unable to load created order' }, { status: 503 });
      }

      await recordSecurityAudit('orders.create_manual', {
        actorId: auth.userId,
        details: { orderNumber: created.order.orderNumber, total: created.order.total },
      });

      return NextResponse.json(
        { success: true, order: created.order },
        { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const auth = await authorizeApi();
    if (!auth.ok) return auth.response;

    const headerKey = request.headers.get('idempotency-key');
    const parsed = createCommerceOrderSchema.safeParse(rawBody);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid order details' }, { status: 400 });

    const idempotencyKey = headerKey?.trim() || parsed.data.idempotencyKey;
    if (!/^[A-Za-z0-9_-]{8,100}$/.test(idempotencyKey)) {
      return NextResponse.json({ error: 'Invalid idempotency key' }, { status: 400 });
    }

    const body = parsed.data;
    const pricing = await calculatePricing({
      items: body.items,
      couponCode: body.couponCode,
      customerId: auth.userId,
    });

    const canonical = JSON.stringify({
      customerId: auth.userId,
      customer: body.customer,
      email: body.email ?? '',
      phone: body.phone,
      address: body.address,
      area: body.area ?? '',
      deliveryInstructions: body.deliveryInstructions ?? '',
      couponCode: pricing.couponCode,
      paymentProvider: body.paymentProvider,
      cardLast4: body.cardLast4 ?? '',
      items: pricing.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    });
    const requestHash = createHash('sha256').update(canonical).digest('hex');

    const result = await createOrder({
      customerId: auth.userId,
      customer: body.customer,
      email: body.email ?? '',
      phone: body.phone,
      address: body.address,
      area: body.area ?? 'Accra',
      deliveryInstructions: body.deliveryInstructions ?? '',
      couponCode: pricing.couponCode,
      payment: body.paymentProvider,
      paymentProvider: body.paymentProvider,
      cardLast4: body.cardLast4 ?? null,
      items: body.items,
      idempotencyKey,
      requestHash,
    });

    if (!result.order) return NextResponse.json({ error: 'Unable to load created order' }, { status: 503 });

    return NextResponse.json({
      success: true,
      order: result.order,
      pricing: result.totals,
      replayed: result.replayed,
      notifications: notifications(result.order),
    });
  } catch (error) {
    if (error instanceof OrderError) return orderError(error);
    return commerceError(error);
  }
}

export async function PATCH(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:update', 60, 60_000);
  if (limited) return limited;

  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json({ error: 'Invalid order update' }, { status: 400 });
    }

    const bodyRecord =
      rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)
        ? (rawBody as Record<string, unknown>)
        : {};

    const isFullEdit =
      bodyRecord.mode === 'edit' ||
      'customer' in bodyRecord ||
      'email' in bodyRecord ||
      'phone' in bodyRecord ||
      'address' in bodyRecord ||
      'area' in bodyRecord ||
      'deliveryInstructions' in bodyRecord ||
      'paymentProvider' in bodyRecord ||
      'paymentStatus' in bodyRecord ||
      'deliveryFee' in bodyRecord ||
      'discount' in bodyRecord ||
      'items' in bodyRecord;

    if (isFullEdit) {
      const auth = await authorizeApi({
        permission: 'orders.update',
        requireOwner: true,
        requireRecentReauth: true,
      });
      if (!auth.ok) return auth.response;

      const parsedEdit = updateOrderDetailsSchema.safeParse(rawBody);
      if (!parsedEdit.success) {
        const issue = parsedEdit.error.issues[0]?.message || 'Invalid order edit payload';
        return NextResponse.json({ error: issue }, { status: 400 });
      }

      const updated = await updateOrderDetails({
        ...parsedEdit.data,
        actorId: auth.userId,
      });
      if (!updated) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

      await recordSecurityAudit('orders.edit', {
        actorId: auth.userId,
        details: { orderNumber: updated.orderNumber, fields: Object.keys(parsedEdit.data) },
      });

      return NextResponse.json(
        { success: true, order: updated },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const auth = await authorizeApi({ permission: 'orders.update' });
    if (!auth.ok) return auth.response;

    const parsed = updateOrderSchema.safeParse(rawBody);
    if (!parsed.success) return NextResponse.json({ error: 'Invalid order update' }, { status: 400 });

    const order = await updateOrderStatus(parsed.data.orderId, parsed.data.status);
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 });

    return NextResponse.json({ success: true, order });
  } catch (error) {
    return orderError(error);
  }
}

export async function DELETE(request: NextRequest) {
  const limited = await rateLimit(request, 'orders:delete', 30, 60_000);
  if (limited) return limited;

  try {
    const auth = await authorizeApi({
      permission: 'orders.update',
      requireOwner: true,
      requireRecentReauth: true,
    });
    if (!auth.ok) return auth.response;

    let rawBody: unknown = null;
    try {
      rawBody = await request.json();
    } catch {
      const idParam = request.nextUrl.searchParams.get('id')?.trim();
      if (idParam) rawBody = { identifiers: [idParam] };
    }

    const parsed = deleteOrdersBatchSchema.safeParse(rawBody);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]?.message || 'Select at least one order to delete';
      return NextResponse.json({ error: issue }, { status: 400 });
    }

    const result = await deleteOrders(parsed.data.identifiers, auth.userId);
    if (result.deletedCount === 0) {
      return NextResponse.json({ error: 'Matching order not found' }, { status: 404 });
    }

    await recordSecurityAudit('orders.delete', {
      actorId: auth.userId,
      details: { deletedCount: result.deletedCount, orderNumbers: result.deletedOrderNumbers },
    });

    return NextResponse.json(
      { success: true, ...result },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch (error) {
    return orderError(error);
  }
}
