import { ContentStatus } from '@prisma/client';
import { z } from 'zod';
import { pageSchema } from '../../validators.js';

const rating = z.int().min(1).max(5);
// Chuỗi trống nghĩa là chỉ chấm sao
const body = z.string().trim().max(2000).regex(/^[^\0]*$/).transform((text) => text || null);

export const createReviewSchema = z.strictObject({ productId: z.uuid(), rating, body: body.default(null) });
export const updateReviewSchema = z.strictObject({ rating, body: body.default(null) });
export const reviewParamsSchema = z.object({ id: z.uuid() });
export const moderationQuerySchema = pageSchema.extend({ status: z.enum(ContentStatus).default('PENDING') });
export const moderateReviewSchema = z.strictObject({ status: z.enum(['PUBLISHED', 'HIDDEN']) });

export type ReviewContent = z.infer<typeof updateReviewSchema>;
