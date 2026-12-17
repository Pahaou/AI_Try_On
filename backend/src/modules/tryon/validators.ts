import { z } from 'zod';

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

/** Nội dung hộp đồng ý. Đổi lời thì đổi cả số này ở frontend, để biết người dùng đã đồng ý với bản nào. */
export const consentSchema = z.strictObject({ consentVersion: z.literal('2026-12') });
export const saveResultSchema = consentSchema.extend({ intensity: z.coerce.number().min(0).max(1) });

export type FinishSession = z.infer<typeof finishSessionSchema>;
