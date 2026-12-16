import { TryOnType } from '@prisma/client';
import { z } from 'zod';

export const productQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  tryOnType: z.enum(TryOnType).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12)
});

export type ProductQuery = z.infer<typeof productQuerySchema>;

export const productParamsSchema = z.object({ id: z.uuid() });
