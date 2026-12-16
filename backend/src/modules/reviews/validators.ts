import { z } from 'zod';
import { textSchema } from '../../validators.js';

const rating = z.int().min(1).max(5);
// Chuỗi trống nghĩa là chỉ chấm sao
const body = textSchema(2000).transform((text) => text || null);

export const createReviewSchema = z.strictObject({ productId: z.uuid(), rating, body: body.default(null) });
export const updateReviewSchema = z.strictObject({ rating, body: body.default(null) });
export const reviewParamsSchema = z.object({ id: z.uuid() });

export type ReviewContent = z.infer<typeof updateReviewSchema>;
