export interface CatalogProductVariantRecord {
  id: string;
  sizeMl: number;
  label: string;
  price: number;
  currency: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
  isBestSeller: boolean;
  isActive: boolean;
  ingredients: string[];
  nutrition: { calories: number; carbs: number; protein: number; fat: number };
  image: string;
  rating: number;
  reviews: number;
}

export interface ProductInput {
  name: string;
  slug: string;
  subtitle: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  image: string;
  ingredients: string[];
  nutrition: { calories: number; carbs: number; protein: number; fat: number };
  isBestSeller: boolean;
  isActive: boolean;
}

export interface CommerceCampaign {
  id: string;
  code: string;
  discount: number;
  type: 'percentage' | 'fixed';
  minOrder: number;
  description: string;
  status: 'draft' | 'scheduled' | 'active' | 'paused' | 'expired';
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number | null;
  usedCount: number;
  maxUsesPerCustomer: number | null;
  maxDiscount: number | null;
  campaignMaxDiscount: number | null;
  campaignMaxUses: number | null;
  campaignUsesCount: number;
  startsAt: string | null;
  allowedCustomerIds: string[];
  stackable: boolean;
  campaignId: string | null;
}

export interface CampaignInput {
  code: string;
  discount: number;
  type: 'percentage' | 'fixed';
  minOrder: number;
  description: string;
  status: 'draft' | 'scheduled' | 'active' | 'paused' | 'expired';
  isActive: boolean;
  expiresAt?: string | null;
  maxUses?: number | null;
  maxUsesPerCustomer?: number | null;
  maxDiscount?: number | null;
  stackable?: boolean;
}

export interface PricingItem {
  productId: string;
  name: string;
  slug: string;
  price: number;
  quantity: number;
  image: string;
}

export interface PricingResult {
  items: PricingItem[];
  rawSubtotal: number;
  discount: number;
  subtotal: number;
  deliveryFee: number;
  total: number;
  couponCode: string | null;
  currency: string;
}

export interface OrderItemDetail {
  productId?: string | null;
  productSlug?: string | null;
  name: string;
  qty: number;
  price: number;
  img?: string;
}

export interface CommerceOrder {
  id: string;
  uuid?: string;
  orderNumber: string;
  customer: string;
  email: string;
  phone: string;
  items: number;
  total: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  payment: string;
  paymentMethod: string;
  paymentStatus: string;
  status: 'Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
  date: string;
  time: string;
  createdAt: string;
  itemDetails: OrderItemDetail[];
  address: string;
  area: string;
  notes: string;
  cardLast4: string | null;
  customerId: string | null;
}

export interface CustomerOrderSummary {
  pending: number;
  preparing: number;
  outForDelivery: number;
  delivered: number;
  active: number;
  total: number;
}

export interface CreateOrderInput {
  customerId: string;
  customer: string;
  email: string;
  phone: string;
  address: string;
  area: string;
  deliveryInstructions: string;
  couponCode: string | null;
  payment: string;
  paymentProvider: 'mtn_momo' | 'cod';
  cardLast4: string | null;
  items: Array<{ productId: string; quantity: number }>;
  idempotencyKey: string;
  requestHash: string;
}

export interface ManualOrderItemInput {
  productId?: string | null;
  productName: string;
  productSlug?: string | null;
  imageUrl?: string | null;
  quantity: number;
  unitPrice?: number;
}

export interface CreateManualOrderInput {
  actorId: string;
  customer: string;
  email?: string | null;
  phone: string;
  address: string;
  area?: string;
  deliveryInstructions?: string;
  status: CommerceOrder['status'];
  paymentProvider: 'mtn_momo' | 'telecel_cash' | 'at_money' | 'card' | 'cod' | 'bank_transfer';
  paymentStatus: 'pending' | 'paid' | 'failed' | 'refunded';
  deliveryFee: number;
  discount: number;
  placedAt?: string | null;
  deductStock?: boolean;
  items: ManualOrderItemInput[];
}

export interface UpdateOrderDetailsInput {
  actorId: string;
  orderId: string;
  customer?: string;
  email?: string | null;
  phone?: string;
  address?: string;
  area?: string;
  deliveryInstructions?: string;
  status?: CommerceOrder['status'];
  paymentProvider?: 'mtn_momo' | 'telecel_cash' | 'at_money' | 'card' | 'cod' | 'bank_transfer';
  paymentStatus?: 'pending' | 'paid' | 'failed' | 'refunded';
  deliveryFee?: number;
  discount?: number;
  items?: ManualOrderItemInput[];
}
