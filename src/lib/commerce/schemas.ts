import { z } from 'zod';

export const productInputSchema = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  subtitle: z.string().trim().max(300).default(''),
  description: z.string().trim().max(2000).default(''),
  category: z.string().trim().min(1).max(100),
  price: z.coerce.number().finite().nonnegative().max(100000),
  stock: z.coerce.number().int().nonnegative().max(1000000),
  image: z.string().trim().max(500).default(''),
  ingredients: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  nutrition: z.object({
    calories: z.coerce.number().finite().nonnegative(),
    carbs: z.coerce.number().finite().nonnegative(),
    protein: z.coerce.number().finite().nonnegative(),
    fat: z.coerce.number().finite().nonnegative(),
  }),
  isBestSeller: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const campaignInputSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(50).regex(/^[A-Z0-9_-]+$/),
  discount: z.coerce.number().finite().positive().max(100000),
  type: z.enum(['percentage', 'fixed']),
  minOrder: z.coerce.number().finite().nonnegative().max(100000),
  description: z.string().trim().max(500).default(''),
  status: z.enum(['draft', 'scheduled', 'active', 'paused', 'expired']).default('active'),
  isActive: z.boolean().default(true),
  expiresAt: z.string().trim().datetime().nullable().optional(),
  maxUses: z.coerce.number().int().positive().nullable().optional(),
  maxUsesPerCustomer: z.coerce.number().int().positive().nullable().optional(),
  maxDiscount: z.coerce.number().finite().positive().nullable().optional(),
  stackable: z.boolean().default(false),
}).superRefine((value, context) => {
  if (value.type === 'percentage' && value.discount > 100) {
    context.addIssue({
      code: 'custom',
      path: ['discount'],
      message: 'Percentage discounts cannot exceed 100',
    });
  }
});

export const pricingQuoteSchema = z.object({
  items: z.array(z.object({
    productId: z.string().trim().uuid(),
    quantity: z.coerce.number().int().positive().max(100),
  })).min(1).max(100),
  couponCode: z.string().trim().max(50).nullable().optional(),
});

export const createCommerceOrderSchema = z.object({
  customer: z.string().trim().min(1).max(200),
  email: z.string().trim().email().max(254).optional(),
  phone: z.string().trim().min(1).max(50),
  address: z.string().trim().min(1).max(500),
  area: z.string().trim().max(100).optional(),
  deliveryInstructions: z.string().trim().max(1000).optional(),
  couponCode: z.string().trim().max(50).nullable().optional(),
  paymentProvider: z.enum(['mtn_momo', 'telecel_cash', 'at_money', 'card', 'cod']),
  cardLast4: z.string().trim().regex(/^\d{0,4}$/).nullable().optional(),
  items: z.array(z.object({
    productId: z.string().trim().uuid(),
    quantity: z.coerce.number().int().positive().max(100),
  })).min(1).max(100),
  idempotencyKey: z.string().trim().min(8).max(100).regex(/^[A-Za-z0-9_-]+$/),
});

export const manualOrderItemSchema = z.object({
  productId: z.string().uuid().nullable().optional(),
  productName: z.string().trim().min(1).max(160),
  productSlug: z.string().trim().max(160).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  quantity: z.coerce.number().int().min(1).max(500),
  unitPrice: z.coerce.number().finite().min(0).max(50000).optional(),
});

export const createManualOrderSchema = z.object({
  manual: z.literal(true).optional(),
  customer: z.string().trim().min(2).max(120),
  email: z.union([z.string().trim().email().max(180), z.literal('')]).optional().nullable(),
  phone: z.string().trim().min(7).max(40),
  address: z.string().trim().min(3).max(240),
  area: z.string().trim().max(120).optional().default(''),
  deliveryInstructions: z.string().trim().max(300).optional().default(''),
  status: z.enum(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).default('Pending'),
  paymentProvider: z
    .enum(['mtn_momo', 'telecel_cash', 'at_money', 'card', 'cod', 'bank_transfer'])
    .default('cod'),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).default('pending'),
  deliveryFee: z.coerce.number().finite().min(0).max(2000).optional().default(0),
  discount: z.coerce.number().finite().min(0).max(50000).optional().default(0),
  placedAt: z.string().datetime().optional().nullable(),
  deductStock: z.boolean().optional().default(true),
  items: z.array(manualOrderItemSchema).min(1).max(50),
});

export const updateOrderDetailsSchema = z.object({
  orderId: z.string().trim().min(1).max(80),
  customer: z.string().trim().min(2).max(120).optional(),
  email: z.union([z.string().trim().email().max(180), z.literal('')]).optional().nullable(),
  phone: z.string().trim().min(7).max(40).optional(),
  address: z.string().trim().min(3).max(240).optional(),
  area: z.string().trim().max(120).optional(),
  deliveryInstructions: z.string().trim().max(300).optional(),
  status: z.enum(['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled']).optional(),
  paymentProvider: z
    .enum(['mtn_momo', 'telecel_cash', 'at_money', 'card', 'cod', 'bank_transfer'])
    .optional(),
  paymentStatus: z.enum(['pending', 'paid', 'failed', 'refunded']).optional(),
  deliveryFee: z.coerce.number().finite().min(0).max(2000).optional(),
  discount: z.coerce.number().finite().min(0).max(50000).optional(),
  items: z.array(manualOrderItemSchema).min(1).max(50).optional(),
});

export const deleteOrdersBatchSchema = z.object({
  identifiers: z.array(z.string().trim().min(1).max(80)).min(1).max(100),
});
