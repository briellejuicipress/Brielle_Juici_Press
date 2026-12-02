export type UserRole = 'customer' | 'vendor' | 'staff' | 'manager' | 'admin' | 'super_admin';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar?: string;
  role: UserRole;
  phone?: string;
  addresses?: Address[];
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  isActive: boolean;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  area: string;
  city: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
  isDefault: boolean;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  order: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  shortDescription?: string;
  price: number;
  compareAtPrice?: number;
  images: ProductImage[];
  categoryId: string;
  category?: Category;
  ingredients: string[];
  nutritionInfo: NutritionInfo;
  tags: string[];
  isActive: boolean;
  isFeatured: boolean;
  trackInventory: boolean;
  stockQuantity: number;
  lowStockThreshold: number;
  weight?: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
  };
  seoTitle?: string;
  seoDescription?: string;
  rating: number;
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  alt?: string;
  order: number;
  isPrimary: boolean;
}

export interface NutritionInfo {
  servingSize: string;
  calories: number;
  totalFat: number;
  saturatedFat: number;
  transFat: number;
  cholesterol: number;
  sodium: number;
  totalCarbohydrate: number;
  dietaryFiber: number;
  totalSugars: number;
  addedSugars: number;
  protein: number;
  vitaminD: number;
  calcium: number;
  iron: number;
  potassium: number;
}

export interface CartItem {
  id: string;
  productId: string;
  product: Product;
  quantity: number;
  addedAt: string;
}

export interface Cart {
  id: string;
  userId?: string;
  sessionId?: string;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  updatedAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded';
export type PaymentMethod = 'mobile_money' | 'card' | 'bank_transfer' | 'cash_on_delivery';

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  productImage?: string;
  price: number;
  quantity: number;
  total: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  user?: User;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  tax: number;
  total: number;
  shippingAddress: Address;
  billingAddress?: Address;
  deliveryInstructions?: string;
  estimatedDeliveryAt?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentStatus;
  reference: string;
  providerReference?: string;
  provider: string;
  metadata?: Record<string, unknown>;
  paidAt?: string;
  createdAt: string;
}

export interface Delivery {
  id: string;
  orderId: string;
  driverId?: string;
  driver?: User;
  status: 'assigned' | 'picked_up' | 'in_transit' | 'delivered' | 'failed';
  pickupAddress: Address;
  deliveryAddress: Address;
  estimatedPickupAt?: string;
  actualPickupAt?: string;
  estimatedDeliveryAt?: string;
  actualDeliveryAt?: string;
  distance?: number;
  duration?: number;
  proofOfDelivery?: {
    image?: string;
    signature?: string;
    notes?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  productId: string;
  type: 'received' | 'shipped' | 'adjustment' | 'waste' | 'return' | 'transfer';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason?: string;
  referenceId?: string;
  referenceType?: 'order' | 'purchase_order' | 'adjustment' | 'waste_log';
  userId: string;
  user?: User;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  user?: User;
  orderId: string;
  rating: number;
  title?: string;
  comment?: string;
  images?: string[];
  isVerified: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Promotion {
  id: string;
  name: string;
  code: string;
  type: 'percentage' | 'fixed_amount' | 'free_delivery' | 'buy_x_get_y';
  value: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  usageLimit?: number;
  usageCount: number;
  userLimit?: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  applicableProducts?: string[];
  applicableCategories?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AnalyticsEvent {
  id: string;
  eventName: string;
  userId?: string;
  sessionId?: string;
  properties: Record<string, unknown>;
  timestamp: string;
}

export interface KPIMetric {
  id: string;
  label: string;
  value: number | string;
  previousValue?: number | string;
  changePercentage?: number;
  trend: 'up' | 'down' | 'neutral';
  format: 'currency' | 'number' | 'percentage' | 'raw';
  target?: number;
}

export interface ChartDataPoint {
  label: string;
  value: number;
  date?: string;
  [key: string]: unknown;
}

export interface TopProduct {
  id: string;
  name: string;
  image?: string;
  unitsSold: number;
  revenue: number;
  growth: number;
}

export interface RecentOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
}

export interface CustomerInsight {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  totalOrders: number;
  totalSpent: number;
  averageOrderValue: number;
  lastOrderAt: string;
  favoriteCategory?: string;
  status: 'active' | 'at_risk' | 'churned' | 'new';
}

export interface InventoryStatus {
  productId: string;
  productName: string;
  productImage?: string;
  currentStock: number;
  reorderLevel: number;
  status: 'in_stock' | 'low_stock' | 'out_of_stock';
  value: number;
  lastMovementAt?: string;
}

export interface DeliveryMetrics {
  activeDeliveries: number;
  pendingDeliveries: number;
  completedToday: number;
  averageDeliveryTime: number;
  onTimeRate: number;
}

export interface Settings {
  general: {
    storeName: string;
    storeEmail: string;
    storePhone: string;
    currency: string;
    timezone: string;
    maintenanceMode: boolean;
  };
  payments: {
    paystackPublicKey: string;
    paystackSecretKey: string;
    mobileMoneyEnabled: boolean;
    cardEnabled: boolean;
    bankTransferEnabled: boolean;
    cashOnDeliveryEnabled: boolean;
  };
  delivery: {
    freeDeliveryThreshold: number;
    standardDeliveryFee: number;
    expressDeliveryFee: number;
    deliveryAreas: string[];
    estimatedDeliveryTime: string;
  };
  notifications: {
    emailNewOrder: boolean;
    emailOrderStatus: boolean;
    smsNewOrder: boolean;
    smsDeliveryUpdates: boolean;
    pushNewOrder: boolean;
  };
  users: {
    allowRegistration: boolean;
    requireEmailVerification: boolean;
    defaultRole: UserRole;
  };
}

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface FilterOptions {
  search?: string;
  status?: string;
  categoryId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  page?: number;
  pageSize?: number;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type ViewMode = 'customer' | 'admin';
export type CustomerRoute =
  | 'home'
  | 'catalog'
  | 'product'
  | 'cart'
  | 'checkout'
  | 'orders'
  | 'order-detail'
  | 'account'
  | 'support';
export type AdminRoute =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'delivery'
  | 'analytics'
  | 'marketing'
  | 'settings';
