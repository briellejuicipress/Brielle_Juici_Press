import { z } from 'zod';

export const ledgerEntryMetadataSchema = z
  .object({
    flavor: z.string().trim().min(1, 'Flavor is required').max(120).optional(),
    size: z.coerce.number().int().positive('Size must be greater than 0').max(10000).optional(),
    quantity: z.coerce.number().int().positive('Quantity must be at least 1').max(1_000_000).optional(),
    unitPrice: z.coerce.number().positive('Unit price must be greater than 0').max(1_000_000).optional(),
    channel: z.string().trim().min(1, 'Channel is required').max(80).optional(),
    buyer: z.string().trim().min(1, 'Buyer is required').max(160).optional(),
  })
  .strict();

export const createLedgerEntrySchema = z
  .object({
    type: z.enum([
      'sale',
      'refund',
      'expense',
      'payment_fee',
      'owner_contribution',
      'loan',
      'transfer',
      'adjustment',
    ]),
    category: z.string().trim().min(1, 'Category is required').max(120),
    description: z.string().trim().min(1, 'Description is required').max(500),
    amount: z
      .number()
      .finite()
      .refine((value) => value !== 0, 'Amount must be non-zero'),
    reference: z.string().trim().max(200).optional(),
    occurredAt: z
      .string()
      .trim()
      .refine((value) => Number.isFinite(Date.parse(value)), 'Invalid occurredAt'),
    metadata: ledgerEntryMetadataSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'sale' && data.metadata) {
      if (!data.metadata.flavor) {
        ctx.addIssue({ code: 'custom', path: ['metadata', 'flavor'], message: 'Flavor / sale item is required.' });
      }
      if (!data.metadata.quantity || data.metadata.quantity < 1) {
        ctx.addIssue({ code: 'custom', path: ['metadata', 'quantity'], message: 'Quantity must be at least 1.' });
      }
      if (!data.metadata.unitPrice || data.metadata.unitPrice <= 0) {
        ctx.addIssue({ code: 'custom', path: ['metadata', 'unitPrice'], message: 'Unit price must be greater than 0.' });
      }
      if (!data.metadata.buyer) {
        ctx.addIssue({ code: 'custom', path: ['metadata', 'buyer'], message: 'Buyer / client name is required.' });
      }
      if (!data.metadata.channel) {
        ctx.addIssue({ code: 'custom', path: ['metadata', 'channel'], message: 'Sales channel is required.' });
      }
    }
  });

export const updateLedgerEntrySchema = createLedgerEntrySchema.safeExtend({
  id: z.string().uuid('Invalid ledger entry id'),
});

export const deleteLedgerQuerySchema = z.object({
  id: z.string().uuid('Invalid ledger entry id'),
});

export const deleteLedgerBatchSchema = z.object({
  ids: z
    .array(z.string().uuid('Invalid ledger entry id'))
    .min(1, 'Select at least one manual ledger entry to delete')
    .max(100, 'At most 100 entries can be deleted at once'),
});
