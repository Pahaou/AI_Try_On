import { z } from 'zod';
import { textSchema } from '../../validators.js';

/** Đủ cho một câu trả lời của trợ lý; câu trả lời dài hơn bị cắt để gửi lại được ở lượt sau. */
export const REPLY_LENGTH = 2000;

export const messagesSchema = z.strictObject({
  messages: z
    .array(
      z.discriminatedUnion('role', [
        z.strictObject({ role: z.literal('user'), content: textSchema(500).min(1) }),
        z.strictObject({ role: z.literal('assistant'), content: textSchema(REPLY_LENGTH).min(1) })
      ])
    )
    .min(1)
    .max(20)
    .refine((messages) => messages.at(-1)?.role === 'user', 'Tin nhắn cuối phải là câu hỏi')
});

export type Messages = z.infer<typeof messagesSchema>['messages'];
