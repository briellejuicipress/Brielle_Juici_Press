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
