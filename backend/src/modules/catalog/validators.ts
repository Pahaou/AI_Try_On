import { TryOnType } from '@prisma/client';
import { z } from 'zod';

export const productQuerySchema = z.object({
  // PostgreSQL không nhận ký tự NUL. Chuẩn hóa NFC vì một số bàn phím gửi dấu tách rời khỏi chữ.
  q: z.string().trim().max(100).regex(/^[^\0]*$/).normalize('NFC').optional(),
  categoryId: z.uuid().optional(),
  brandId: z.uuid().optional(),
  tryOnType: z.enum(TryOnType).optional(),
  featured: z.stringbool().optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12)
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
