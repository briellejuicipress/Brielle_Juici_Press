export interface ProductSizeOption {
  sizeMl: number;
  label: string;
  skuSuffix: string;
  price: number;
  sortOrder: number;
  nutritionScale: number;
}

export interface ProductVariant {
  id?: string;
  sizeMl: number;
  label: string;
  sku?: string;
  price: number;
  sortOrder?: number;
  isActive?: boolean;
}

export interface CanonicalProductDefinition {
  name: string;
  slug: string;
  sku: string;
  subtitle: string;
  description: string;
  category: 'Classic' | 'Tropical' | 'Detox' | 'Wellness' | 'Packages';
  price: number;
  stock: number;
  reorderLevel: number;
  isBestSeller: boolean;
  isActive: boolean;
  ingredients: string[];
  nutrition: {
    calories: number;
    carbs: number;
    protein: number;
    fat: number;
  };
  image: string;
  rating: number;
  reviews: number;
  variants: ProductVariant[];
}

export const PRODUCT_CATEGORIES = ['Classic', 'Tropical', 'Detox', 'Wellness', 'Packages'] as const;

export const DEFAULT_PRODUCT_SIZE_ML = 250;

/**
 * Standard retail bottle & bulk jug sizes offered across all six BRIELLE JUICI PRESS blends.
 */
export const PRODUCT_SIZE_OPTIONS: readonly ProductSizeOption[] = [
  { sizeMl: 250, label: '250 ml', skuSuffix: '250ML', price: 20, sortOrder: 1, nutritionScale: 1 },
  { sizeMl: 350, label: '350 ml', skuSuffix: '350ML', price: 25, sortOrder: 2, nutritionScale: 1.4 },
  { sizeMl: 500, label: '500 ml', skuSuffix: '500ML', price: 30, sortOrder: 3, nutritionScale: 2 },
  { sizeMl: 4000, label: '4 liters', skuSuffix: '4L', price: 230, sortOrder: 4, nutritionScale: 16 },
] as const;

export const ORDER_SIZES = [250, 350, 500, 4000] as const;

export const ORDER_TIER_DEFS = [
  { key: 'single', label: 'Single' },
  { key: '50-199', label: '50 – 199 bottles' },
  { key: '200-500', label: '200 – 500 bottles' },
  { key: 'above500', label: 'Above 500 bottles' },
] as const;

export type OrderTierKey = (typeof ORDER_TIER_DEFS)[number]['key'];

export const STANDARD_ORDER_PRICE_TABLE: Readonly<Record<OrderTierKey, Record<number, number>>> = {
  single: { 250: 20, 350: 25, 500: 30, 4000: 230 },
  '50-199': { 250: 18, 350: 23, 500: 28, 4000: 230 },
  '200-500': { 250: 16, 350: 21, 500: 26, 4000: 230 },
  above500: { 250: 13, 350: 18, 500: 25, 4000: 230 },
};

/**
 * Formats a milliliter volume into BRIELLE's customer-facing bottle/jug size label.
 */
export function formatSizeLabel(sizeMl: number | null | undefined): string {
  if (!sizeMl || !Number.isFinite(sizeMl) || sizeMl <= 0) return '250 ml';
  const matched = PRODUCT_SIZE_OPTIONS.find((option) => option.sizeMl === Math.round(sizeMl));
  if (matched) return matched.label;
  if (sizeMl >= 1000 && sizeMl % 1000 === 0) {
    const liters = sizeMl / 1000;
    return `${liters} ${liters === 1 ? 'liter' : 'liters'}`;
  }
  return `${Math.round(sizeMl)} ml`;
}

/**
 * Builds the default four-size variant list for a BRIELLE juice blend.
 */
export function createStandardVariants(skuPrefix: string): ProductVariant[] {
  return PRODUCT_SIZE_OPTIONS.map((option) => ({
    sizeMl: option.sizeMl,
    label: option.label,
    sku: `${skuPrefix}-${option.skuSuffix}`,
    price: option.price,
    sortOrder: option.sortOrder,
    isActive: true,
  }));
}

/**
 * Resolves the authoritative retail variant for a requested size, falling back to the base product.
 */
export function resolveProductVariant(
  product: { price: number; sku?: string; variants?: readonly ProductVariant[] },
  sizeMl?: number | null
): ProductVariant {
  const variants = Array.isArray(product.variants) ? product.variants.filter((v) => v.isActive !== false) : [];
  if (variants.length === 0) {
    const fallbackSize = sizeMl && Number.isFinite(sizeMl) && sizeMl > 0 ? Math.round(sizeMl) : DEFAULT_PRODUCT_SIZE_ML;
    return {
      sizeMl: fallbackSize,
      label: formatSizeLabel(fallbackSize),
      sku: product.sku,
      price: product.price,
      sortOrder: 1,
      isActive: true,
    };
  }

  if (sizeMl != null) {
    const exact = variants.find((v) => v.sizeMl === Math.round(sizeMl));
    if (exact) return exact;
  }

  return (
    variants.find((v) => v.sizeMl === DEFAULT_PRODUCT_SIZE_ML) ??
    variants[0]!
  );
}

/**
 * Canonical active product catalogue for BRIELLE JUICI PRESS.
 */
export const CANONICAL_CATALOG_PRODUCTS: readonly CanonicalProductDefinition[] = [
  {
    name: 'Cool Tropics',
    slug: 'cool-tropics',
    sku: 'BJP-CT-250',
    subtitle: 'Pineapple + Mint',
    description:
      'Crisp Ghanaian cayenne pineapple cold-pressed with hand-picked garden mint leaves for a cooling, refreshing citrus-herbal lift. Zero added sugar or water.',
    category: 'Tropical',
    price: 20,
    stock: 55,
    reorderLevel: 12,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Fresh Mint'],
    nutrition: { calories: 115, carbs: 28, protein: 1, fat: 0 },
    image: '/products/cool-tropics.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-CT'),
  },
  {
    name: 'Golden Passion',
    slug: 'golden-passion',
    sku: 'BJP-GP-250',
    subtitle: 'Pineapple + Passion',
    description:
      'Sun-ripened Ghanaian pineapple layered with aromatic passionfruit nectar. Bright, tangy, and rich in natural vitamin C.',
    category: 'Tropical',
    price: 20,
    stock: 50,
    reorderLevel: 12,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Passionfruit'],
    nutrition: { calories: 125, carbs: 30, protein: 1, fat: 0 },
    image: '/products/golden-passion.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-GP'),
  },
  {
    name: 'Crimson Gold',
    slug: 'crimson-gold',
    sku: 'BJP-CG-250',
    subtitle: 'Pineapple + Beetroot',
    description:
      'Sweet golden pineapple balanced with earthy crimson beetroot. Packed with natural dietary nitrates and antioxidants for stamina and daily vitality.',
    category: 'Detox',
    price: 20,
    stock: 45,
    reorderLevel: 10,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Beetroot'],
    nutrition: { calories: 120, carbs: 28, protein: 2, fat: 0 },
    image: '/products/crimson-gold.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-CG'),
  },
  {
    name: 'Ginger Zing',
    slug: 'ginger-zing',
    sku: 'BJP-GZ-250',
    subtitle: 'Pineapple + Ginger',
    description:
      'Cold-pressed sweet pineapple infused with fiery fresh West African ginger root for immunity, digestion, and clean natural energy.',
    category: 'Wellness',
    price: 20,
    stock: 60,
    reorderLevel: 15,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Fresh Ginger'],
    nutrition: { calories: 118, carbs: 29, protein: 1, fat: 0 },
    image: '/products/ginger-zing.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-GZ'),
  },
  {
    name: 'Tropic Mist',
    slug: 'tropic-mist',
    sku: 'BJP-TM-250',
    subtitle: 'Pineapple + Soursop',
    description:
      'Velvety cold-pressed soursop paired with bright pineapple. Smooth, delicately floral, and prized for tropical antioxidant richness.',
    category: 'Wellness',
    price: 20,
    stock: 40,
    reorderLevel: 10,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Pineapple', 'Soursop'],
    nutrition: { calories: 130, carbs: 32, protein: 2, fat: 0 },
    image: '/products/tropic-mist.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-TM'),
  },
  {
    name: 'Sweet Melon',
    slug: 'sweet-melon',
    sku: 'BJP-SM-250',
    subtitle: 'Watermelon + Banana',
    description:
      'Hydrating crimson watermelon blended gently with creamy ripe banana for silky sweetness, natural electrolytes, and effortless refreshment.',
    category: 'Classic',
    price: 20,
    stock: 52,
    reorderLevel: 12,
    isBestSeller: false,
    isActive: true,
    ingredients: ['Watermelon', 'Ripe Banana'],
    nutrition: { calories: 110, carbs: 27, protein: 1, fat: 0 },
    image: '/products/sweet-melon.png',
    rating: 0,
    reviews: 0,
    variants: createStandardVariants('BJP-SM'),
  },
] as const;

export const CHRISTMAS_FESTIVE_PACKAGES: readonly CanonicalProductDefinition[] = [
  {
    name: 'THE ROYAL BOX',
    slug: 'the-royal-box',
    sku: 'BJP-PKG-ROYAL-60',
    subtitle: '60 × 350ml Bottles',
    description:
      'Our flagship Christmas festive hamper featuring 60 chilled 350ml bottles of 100% cold-pressed BRIELLE juice across our full signature assortment — pressed fresh in Accra with zero added sugar and zero added water for corporate gifting, family celebrations, and festive hosting.',
    category: 'Packages',
    price: 1499,
    stock: 25,
    reorderLevel: 5,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Mint', 'Passionfruit', 'Watermelon', 'Beetroot', 'Hibiscus', 'Ginger', 'Citrus'],
    nutrition: { calories: 118, carbs: 27, protein: 1, fat: 0 },
    image: '/products/the-royal-box.png',
    rating: 0,
    reviews: 0,
    variants: [
      {
        sizeMl: 350,
        label: '60 × 350ml Bottles',
        sku: 'BJP-PKG-ROYAL-60-350ML',
        price: 1499,
        sortOrder: 1,
        isActive: true,
      },
    ],
  },
  {
    name: 'THE GOLDEN BOX',
    slug: 'the-golden-box',
    sku: 'BJP-PKG-GOLDEN-40',
    subtitle: '40 × 350ml Bottles',
    description:
      'An executive Christmas festive collection of 40 chilled 350ml cold-pressed juice bottles spanning Cool Tropics, Golden Passion, Crimson Gold, Ginger Zing, Tropic Mist, and Sweet Melon — pure sun-ripened Ghanaian fruit with zero added sugar or water.',
    category: 'Packages',
    price: 999,
    stock: 25,
    reorderLevel: 5,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Passionfruit', 'Citrus', 'Fresh Ginger', 'Watermelon', 'Soursop', 'Banana', 'Mint'],
    nutrition: { calories: 115, carbs: 26, protein: 1, fat: 0 },
    image: '/products/the-golden-box.png',
    rating: 0,
    reviews: 0,
    variants: [
      {
        sizeMl: 350,
        label: '40 × 350ml Bottles',
        sku: 'BJP-PKG-GOLDEN-40-350ML',
        price: 999,
        sortOrder: 1,
        isActive: true,
      },
    ],
  },
  {
    name: 'THE FESTIVE BOX',
    slug: 'the-festive-box',
    sku: 'BJP-PKG-FESTIVE-24',
    subtitle: '24 × 350ml Bottles',
    description:
      "A curated holiday gift box filled with 24 chilled 350ml cold-pressed bottles across BRIELLE's six signature blends — ideal for festive dinner tables, wellness gifting, and refreshing Christmas gatherings across Accra.",
    category: 'Packages',
    price: 599,
    stock: 30,
    reorderLevel: 5,
    isBestSeller: true,
    isActive: true,
    ingredients: ['Pineapple', 'Watermelon', 'Mint', 'Passionfruit', 'Beetroot', 'Ginger', 'Citrus', 'Soursop'],
    nutrition: { calories: 112, carbs: 25, protein: 1, fat: 0 },
    image: '/products/the-festive-box.png',
    rating: 0,
    reviews: 0,
    variants: [
      {
        sizeMl: 350,
        label: '24 × 350ml Bottles',
        sku: 'BJP-PKG-FESTIVE-24-350ML',
        price: 599,
        sortOrder: 1,
        isActive: true,
      },
    ],
  },
] as const;

export const DEFAULT_DELIVERY_FEE = 10;
export const DEFAULT_FREE_DELIVERY_THRESHOLD = 150;

export const ORDER_FORM_FLAVORS = CANONICAL_CATALOG_PRODUCTS.map((product) => ({
  name: product.name,
  slug: product.slug,
  blend: product.subtitle,
}));

export const LEDGER_PRICING_BY_SIZE: Readonly<Record<number, readonly (readonly [number, number, number])[]>> = {
  250: [
    [1, 49, 20],
    [50, 199, 18],
    [200, 500, 16],
    [501, Number.POSITIVE_INFINITY, 13],
  ],
  350: [
    [1, 49, 25],
    [50, 199, 23],
    [200, 500, 21],
    [501, Number.POSITIVE_INFINITY, 18],
  ],
  500: [
    [1, 49, 30],
    [50, 199, 28],
    [200, 500, 26],
    [501, Number.POSITIVE_INFINITY, 25],
  ],
  4000: [[1, Number.POSITIVE_INFINITY, 230]],
};

export type OrderFormPriceMatrix = Record<string, Record<string, Record<string, number>>>;

/**
 * Generates the default order-form pricing matrix keyed by blend name, tier, and milliliter size.
 */
export function buildDefaultOrderFormPrices(): OrderFormPriceMatrix {
  const prices: OrderFormPriceMatrix = {};
  for (const flavor of ORDER_FORM_FLAVORS) {
    prices[flavor.name] = {};
    for (const tier of ORDER_TIER_DEFS) {
      const tierTable = STANDARD_ORDER_PRICE_TABLE[tier.key];
      prices[flavor.name][tier.key] = {
        '250': tierTable[250],
        '350': tierTable[350],
        '500': tierTable[500],
        '4000': tierTable[4000],
      };
    }
  }
  return prices;
}
