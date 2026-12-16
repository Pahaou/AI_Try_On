import { TryOnType } from '@prisma/client';
import { z } from 'zod';
import { pageSchema } from '../../validators.js';

export const productQuerySchema = pageSchema.extend({
  // PostgreSQL không nhận ký tự NUL. Chuẩn hóa NFC vì một số bàn phím gửi dấu tách rời khỏi chữ.
  q: z.string().trim().max(100).regex(/^[^\0]*$/).normalize('NFC').optional(),
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  tryOnType: z.enum(TryOnType).optional(),
  featured: z.stringbool().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest')
});

export type ProductQuery = z.infer<typeof productQuerySchema>;

/** Nhận UUID hoặc slug, vì đường dẫn trang chi tiết dùng slug. */
export const productParamsSchema = z.object({
  id: z.union([
    z.uuid().transform((id) => ({ id })),
    z.string().regex(/^[a-z0-9-]{1,200}$/).transform((slug) => ({ slug }))
  ])
});

export type ProductKey = z.infer<typeof productParamsSchema>['id'];
