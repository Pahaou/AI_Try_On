import { ReportStatus } from '@prisma/client';
import { z } from 'zod';
import { pageSchema, textSchema } from '../../validators.js';

const reason = textSchema(500).min(1);

/** Đúng một đối tượng, như CHECK trong database. */
export const createReportSchema = z.union([
  z.strictObject({ postId: z.uuid(), reason }),
  z.strictObject({ commentId: z.uuid(), reason }),
  z.strictObject({ reviewId: z.uuid(), reason })
]);
export const reportListSchema = pageSchema.extend({ status: z.enum(ReportStatus).default('OPEN') });
export const closeReportSchema = z.strictObject({ status: z.enum(['RESOLVED', 'DISMISSED']) });

export type ReportInput = z.infer<typeof createReportSchema>;
