import { z } from 'zod';

/** Tham số phân trang chung của mọi danh sách. */
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12)
});
