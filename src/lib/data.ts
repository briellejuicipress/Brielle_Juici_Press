// BRIELLE JUICI PRESS — Centralized Data & Constants with Authentic Branded Product Images

export const PRODUCTS = [
  {
    id: '1',
    name: 'Watermelon Bliss',
    slug: 'watermelon-bliss',
    subtitle: 'Fresh watermelon & mint',
    description: 'Fresh watermelon & mint. 100% natural, no added sugar.',
    category: 'Classic',
    price: 35,
    stock: 120,
    status: 'In Stock' as const,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Watermelon', 'Mint', 'Natural Flavour'],
    nutrition: { calories: 48, carbs: 12, protein: 1, fat: 0 },
    image: '/products/watermelon-bliss.png',
    rating: 4.9,
    reviews: 124,
  },
  {
    id: '2',
    name: 'Pineapple Glow',
    slug: 'pineapple-glow',
    subtitle: 'Pineapple & ginger',
    description: 'Sweet pineapple blended with fresh ginger for tropical immunity.',
    category: 'Tropical',
    price: 40,
    stock: 98,
    status: 'In Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Pineapple', 'Ginger', 'Natural Flavour'],
    nutrition: { calories: 62, carbs: 16, protein: 1, fat: 0 },
    image: '/products/pineapple-glow.png',
    rating: 4.8,
    reviews: 98,
  },
  {
    id: '3',
    name: 'Green Detox',
    slug: 'green-detox',
    subtitle: 'Kale, cucumber & lime',
    description: 'Kale, cucumber & lime. Clean, crisp and packed with nutrients.',
    category: 'Detox',
    price: 42,
    stock: 76,
    status: 'In Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Kale', 'Cucumber', 'Lime', 'Ginger'],
    nutrition: { calories: 38, carbs: 9, protein: 2, fat: 0 },
    image: '/products/green-detox.png',
    rating: 4.7,
    reviews: 87,
  },
  {
    id: '4',
    name: 'Tropical Sunset',
    slug: 'tropical-sunset',
    subtitle: 'Mango, orange & passion fruit',
    description: 'Mango, orange & passion fruit. A vibrant tropical blend.',
    category: 'Tropical',
    price: 42,
    stock: 64,
    status: 'In Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Mango', 'Orange', 'Passion Fruit'],
    nutrition: { calories: 72, carbs: 18, protein: 1, fat: 0 },
    image: '/products/tropical-sunset.png',
    rating: 4.9,
    reviews: 156,
  },
  {
    id: '5',
    name: 'Strawberry Boost',
    slug: 'strawberry-boost',
    subtitle: 'Strawberry & apple',
    description: 'Fresh strawberries blended with crisp apple juice.',
    category: 'Classic',
    price: 38,
    stock: 32,
    status: 'Low Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Strawberry', 'Apple', 'Natural Flavour'],
    nutrition: { calories: 55, carbs: 14, protein: 1, fat: 0 },
    image: '/products/strawberry-boost.png',
    rating: 4.6,
    reviews: 72,
  },
  {
    id: '6',
    name: 'Citrus Cleanse',
    slug: 'citrus-cleanse',
    subtitle: 'Orange, lemon & pineapple',
    description: 'Orange, lemon & pineapple for a zesty immune boost.',
    category: 'Wellness',
    price: 40,
    stock: 48,
    status: 'In Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Orange', 'Lemon', 'Pineapple'],
    nutrition: { calories: 65, carbs: 16, protein: 1, fat: 0 },
    image: '/products/citrus-cleanse.png',
    rating: 4.7,
    reviews: 63,
  },
  {
    id: '7',
    name: 'Beet Balance',
    slug: 'beet-balance',
    subtitle: 'Beetroot, apple & berries',
    description: 'Beetroot, apple & mixed berries for energy and vitality.',
    category: 'Wellness',
    price: 40,
    stock: 48,
    status: 'In Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Beetroot', 'Apple', 'Mixed Berries'],
    nutrition: { calories: 58, carbs: 14, protein: 1, fat: 0 },
    image: '/products/beet-balance.png',
    rating: 4.5,
    reviews: 48,
  },
  {
    id: '8',
    name: 'Herbal Refresh',
    slug: 'herbal-refresh',
    subtitle: 'Cucumber, mint & apple',
    description: 'Cucumber, mint & apple. Calming, hydrating, and refreshing.',
    category: 'Detox',
    price: 37,
    stock: 38,
    status: 'Low Stock' as const,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Cucumber', 'Mint', 'Apple'],
    nutrition: { calories: 32, carbs: 8, protein: 1, fat: 0 },
    image: '/products/herbal-refresh.png',
    rating: 4.6,
    reviews: 51,
  },
];

export const DELIVERY_FEE = 10;

export const FREE_DELIVERY_THRESHOLD = 150;

export const COUPONS = [
  { code: 'RESET20', discountType: 'percentage', discountValue: 20, minOrderAmount: 50 },
  { code: 'DETOXFREE', discountType: 'fixed', discountValue: 35, minOrderAmount: 100 },
  { code: 'ACCRAOFFICE', discountType: 'percentage', discountValue: 15, minOrderAmount: 120 },
  { code: 'GHANA68', discountType: 'fixed', discountValue: 20, minOrderAmount: 80 },
] as const;

export function calculateOrderPricing(
  items: Array<{ name: string; qty: number }>,
  couponCode?: string | null
) {
  const prices = new Map(PRODUCTS.map((product) => [product.name, product.price]));
  const rawSubtotal = items.reduce((sum, item) => {
    const price = prices.get(item.name);
    if (price === undefined) throw new Error(`Unknown product: ${item.name}`);
    const qty = Math.floor(Number(item.qty));
    if (!Number.isFinite(qty) || qty <= 0) throw new Error('Invalid item quantity');
    return sum + price * qty;
  }, 0);

  const coupon = COUPONS.find((entry) => entry.code === String(couponCode ?? '').trim().toUpperCase());
  const discount = coupon && rawSubtotal >= coupon.minOrderAmount
    ? coupon.discountType === 'percentage'
      ? (rawSubtotal * coupon.discountValue) / 100
      : coupon.discountValue
    : 0;

  const discountedSubtotal = Math.round(Math.max(0, rawSubtotal - discount) * 100) / 100;
  const deliveryFee = discountedSubtotal === 0 || discountedSubtotal > FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;

  return {
    rawSubtotal,
    discount: Math.round(discount * 100) / 100,
    subtotal: discountedSubtotal,
    deliveryFee,
    total: Math.round((discountedSubtotal + deliveryFee) * 100) / 100,
  };
}

export const ORDERS = [
  { id: 'ORD-1048', customer: 'Nana Mensah', phone: '+233 24 567 8901', items: 3, total: 120, payment: 'Card', status: 'Delivered', date: 'Aug 26, 2025', time: '2:34 PM', itemDetails: [
    { name: 'Watermelon Bliss', qty: 1, price: 35, img: '/products/watermelon-bliss.png' },
    { name: 'Pineapple Glow', qty: 1, price: 40, img: '/products/pineapple-glow.png' },
    { name: 'Green Detox', qty: 1, price: 42, img: '/products/green-detox.png' },
  ], address: 'Ashaley Botwe, Accra', cardLast4: '4242' },
  { id: 'ORD-1047', customer: 'Ama Serwaa', phone: '+233 50 123 4567', items: 2, total: 95, payment: 'Mobile Money', status: 'Processing', date: 'Aug 26, 2025', time: '11:12 AM', itemDetails: [], address: 'East Legon, Accra', cardLast4: null },
  { id: 'ORD-1046', customer: 'Kojo Boateng', phone: '+233 20 987 6543', items: 4, total: 160, payment: 'Card', status: 'Delivered', date: 'Aug 26, 2025', time: '10:05 AM', itemDetails: [], address: 'Cantonments, Accra', cardLast4: '1234' },
  { id: 'ORD-1045', customer: 'Efua Asante', phone: '+233 54 321 0987', items: 1, total: 85, payment: 'Mobile Money', status: 'Pending', date: 'Aug 25, 2025', time: '4:27 PM', itemDetails: [], address: 'Tema, Ghana', cardLast4: null },
  { id: 'ORD-1044', customer: 'Kwadwo Darko', phone: '+233 55 678 5788', items: 5, total: 240, payment: 'Card', status: 'Delivered', date: 'Aug 25, 2025', time: '1:18 PM', itemDetails: [], address: 'Airport Hills, Accra', cardLast4: '5566' },
  { id: 'ORD-1043', customer: 'Adwoa Yeboah', phone: '+233 57 111 2222', items: 2, total: 90, payment: 'Mobile Money', status: 'Processing', date: 'Aug 25, 2025', time: '9:45 AM', itemDetails: [], address: 'Lapaz, Accra', cardLast4: null },
  { id: 'ORD-1042', customer: 'Isaac Mensah', phone: '+233 27 333 4444', items: 3, total: 135, payment: 'Card', status: 'Shipped', date: 'Aug 24, 2025', time: '5:20 PM', itemDetails: [], address: 'Spintex, Accra', cardLast4: '9988' },
  { id: 'ORD-1041', customer: 'Priscilla Osei', phone: '+233 56 777 8888', items: 2, total: 100, payment: 'Mobile Money', status: 'Delivered', date: 'Aug 24, 2025', time: '12:05 PM', itemDetails: [], address: 'Achimota, Accra', cardLast4: null },
  { id: 'ORD-1040', customer: 'Samuel Ofori', phone: '+233 24 444 6666', items: 1, total: 45, payment: 'Mobile Money', status: 'Cancelled', date: 'Aug 23, 2025', time: '7:18 PM', itemDetails: [], address: 'Adabraka, Accra', cardLast4: null },
  { id: 'ORD-1039', customer: 'Rita Agyemang', phone: '+233 53 222 1111', items: 4, total: 190, payment: 'Mobile Money', status: 'Delivered', date: 'Aug 23, 2025', time: '2:41 PM', itemDetails: [], address: 'Legon, Accra', cardLast4: null },
];

export const REVENUE_DATA = [
  { date: 'Aug 20', revenue: 2800, orders: 38 },
  { date: 'Aug 21', revenue: 3200, orders: 44 },
  { date: 'Aug 22', revenue: 2900, orders: 40 },
  { date: 'Aug 23', revenue: 3800, orders: 52 },
  { date: 'Aug 24', revenue: 4100, orders: 56 },
  { date: 'Aug 25', revenue: 5200, orders: 71 },
  { date: 'Aug 26', revenue: 6100, orders: 84 },
];

export const TOP_PRODUCTS = [
  { name: 'Green Detox', image: '/products/green-detox.png', unitsSold: 324, revenue: 4860 },
  { name: 'Pineapple Glow', image: '/products/pineapple-glow.png', unitsSold: 298, revenue: 4200 },
  { name: 'Watermelon Bliss', image: '/products/watermelon-bliss.png', unitsSold: 276, revenue: 2668 },
  { name: 'Tropical Sunset', image: '/products/tropical-sunset.png', unitsSold: 264, revenue: 2668 },
  { name: 'Others', image: null, unitsSold: 38, revenue: 1520 },
];

export const RECENT_ACTIVITY = [
  { type: 'order', title: 'New order #BRI-1248', detail: 'GH₵ 42.00 · Green Detox', time: '2m ago', color: 'green' },
  { type: 'customer', title: 'Customer registered', detail: 'daniel.kofi@gmail.com', time: '5m ago', color: 'blue' },
  { type: 'payment', title: 'Payment received', detail: 'GH₵ 84.00 · Paystack', time: '12m ago', color: 'gray' },
  { type: 'alert', title: 'Product low stock alert', detail: 'Tropical Sunset (3 left)', time: '18m ago', color: 'red' },
  { type: 'review', title: 'New review', detail: '5 stars · Green Detox', time: '25m ago', color: 'yellow' },
];

export const ANALYTICS_BAR_DATA = [
  { label: 'Aug 1', value: 8 },
  { label: 'Aug 7', value: 14 },
  { label: 'Aug 14', value: 11 },
  { label: 'Aug 21', value: 18 },
  { label: 'Aug 28', value: 22 },
];
