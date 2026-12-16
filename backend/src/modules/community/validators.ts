import { z } from 'zod';
import { moderationSchema, textSchema } from '../../validators.js';

/** Văn bản thuần. Tiêu đề trống nghĩa là không có tiêu đề. */
export const communityPostSchema = z.strictObject({
  title: textSchema(200).transform((text) => text || null).default(null),
  body: textSchema(5000).min(1)
});
export const commentSchema = z.strictObject({ body: textSchema(1000).min(1) });

/** updatedAt là phiên bản quản trị viên đã đọc, để không duyệt nhầm nội dung vừa bị sửa. */
export const moderatePostSchema = moderationSchema.extend({
  updatedAt: z.iso.datetime().transform((value) => new Date(value))
});

export type CommunityPostInput = z.infer<typeof communityPostSchema>;
