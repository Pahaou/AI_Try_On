import { ContentStatus } from '@prisma/client';
import { z } from 'zod';

/** Tham số phân trang chung của mọi danh sách. */
export const pageSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12)
});

/** Chữ người dùng nhập. PostgreSQL không nhận ký tự NUL; NFC vì một số bộ gõ gửi dấu tách rời khỏi chữ. */
export const textSchema = (max: number) => z.string().trim().max(max).regex(/^[^\0]*$/).normalize('NFC');

/** Từ khóa tìm kiếm; chuỗi trống nghĩa là không lọc. */
export const searchSchema = textSchema(100).optional();

export const idParamsSchema = z.object({ id: z.uuid() });

/** Nhận UUID hoặc slug, vì đường dẫn trang chi tiết dùng slug. */
export const keyParamsSchema = z.object({
  id: z.union([
    z.uuid().transform((id) => ({ id })),
    z.string().regex(/^[a-z0-9-]{1,200}$/).transform((slug) => ({ slug }))
  ])
});

export type RecordKey = z.infer<typeof keyParamsSchema>['id'];

export const slugSchema = (max: number) => z.string().max(max).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** Nội dung người dùng gửi, dành cho quản trị viên duyệt. */
export const moderationQuerySchema = pageSchema.extend({ status: z.enum(ContentStatus).default('PENDING') });
export const moderationSchema = z.strictObject({ status: z.enum(['PUBLISHED', 'HIDDEN']) });

/** Khi sửa, ít nhất một trường phải được gửi lên. */
export const forUpdate = <T extends z.ZodRawShape>(schema: z.ZodObject<T>) =>
  schema.partial().refine((data) => Object.keys(data).length > 0, 'Không có thay đổi nào');
