import { storeGet, storeSet } from '@/lib/server-store';
import { ORDERS as INITIAL_ORDERS } from '@/lib/data';

export interface OrderItem {
  name: string;
  qty: number;
  price: number;
  img?: string;
}

export interface OrderRecord {
  id: string;
  customer: string;
  email: string;
  phone: string;
  items: number;
  total: number;
  payment: string;
  paymentProvider?: 'mtn_momo' | 'telecel_cash' | 'at_money' | 'card' | 'cod';
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  date: string;
  time: string;
  itemDetails: OrderItem[];
  address: string;
  area: string;
  cardLast4?: string | null;
  notes?: string;
  customerId?: string | null;
  createdAt: string;
}

const ORDERS_KEY = 'brielle_all_orders';

export async function getAllOrders(): Promise<OrderRecord[]> {
  try {
    const res = await storeGet(ORDERS_KEY);
    if (res.value) {
      const parsed = JSON.parse(res.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.error('Error fetching orders:', err);
  }

  // Format initial orders
  const defaults: OrderRecord[] = INITIAL_ORDERS.map((o) => ({
    id: o.id,
    customer: o.customer,
    email: `${o.customer.toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
    phone: o.phone,
    items: o.items,
    total: o.total,
    payment: o.payment,
    status: o.status as OrderRecord['status'],
    date: o.date,
    time: o.time,
    itemDetails: o.itemDetails.length > 0 ? o.itemDetails : [
      { name: 'Watermelon Bliss', qty: 1, price: 35 },
      { name: 'Green Detox', qty: 1, price: 42 },
    ],
    address: o.address,
    area: 'Accra',
    cardLast4: o.cardLast4,
    createdAt: new Date().toISOString(),
  }));

  await storeSet(ORDERS_KEY, JSON.stringify(defaults));
  return defaults;
}

export async function getOrderById(id: string): Promise<OrderRecord | null> {
  const all = await getAllOrders();
  const cleanId = id.replace('#', '').trim();
  return all.find((o) => o.id === cleanId || o.id === `ORD-${cleanId}`) || null;
}

export async function createOrder(data: Omit<OrderRecord, 'id' | 'date' | 'time' | 'createdAt'> & { id?: string }): Promise<OrderRecord> {
  const all = await getAllOrders();
  const now = new Date();
  const orderId = data.id || `ORD-${1049 + all.length - INITIAL_ORDERS.length}`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dateStr = `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
  const hours = now.getHours();
  const minutes = now.getMinutes().toString().padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const timeStr = `${hours % 12 || 12}:${minutes} ${ampm}`;

  const newOrder: OrderRecord = {
    ...data,
    id: orderId,
    date: dateStr,
    time: timeStr,
    createdAt: now.toISOString(),
  };

  const updated = [newOrder, ...all];
  await storeSet(ORDERS_KEY, JSON.stringify(updated));
  return newOrder;
}

export async function updateOrderStatus(orderId: string, status: OrderRecord['status']): Promise<boolean> {
  const all = await getAllOrders();
  const idx = all.findIndex((o) => o.id === orderId);
  if (idx === -1) return false;
  all[idx].status = status;
  await storeSet(ORDERS_KEY, JSON.stringify(all));
  return true;
}
