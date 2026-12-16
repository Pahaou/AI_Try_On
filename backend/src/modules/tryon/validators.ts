import { z } from 'zod';

export const sessionParamsSchema = z.object({ id: z.uuid() });

export const createSessionSchema = z.strictObject({ shadeId: z.uuid() });

// strictObject: từ chối mọi trường lạ, để dữ liệu khuôn mặt không thể lọt vào metadata.
export const finishSessionSchema = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('SUCCEEDED'),
    // Thời gian phân tích ảnh; bỏ trống khi chỉ đổi màu trên ảnh đã phân tích
    durationMs: z.number().int().min(0).max(600_000).optional(),
    metadata: z.strictObject({ source: z.enum(['UPLOAD', 'CAMERA']) })
  }),
  z.strictObject({
    status: z.literal('FAILED'),
    errorCode: z.string().regex(/^[A-Z_]{1,80}$/),
    metadata: z.strictObject({ source: z.enum(['UPLOAD', 'CAMERA']) })
  })
]);

export type FinishSession = z.infer<typeof finishSessionSchema>;
