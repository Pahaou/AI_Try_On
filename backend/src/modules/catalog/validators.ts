import { TryOnType } from '@prisma/client';
import { z } from 'zod';
import { pageSchema, searchSchema } from '../../validators.js';

export const productQuerySchema = pageSchema.extend({
  q: searchSchema,
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  tryOnType: z.enum(TryOnType).optional(),
  featured: z.stringbool().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest')
});

export type ProductQuery = z.infer<typeof productQuerySchema>;
