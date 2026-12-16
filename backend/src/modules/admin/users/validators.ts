import { UserStatus } from '@prisma/client';
import { z } from 'zod';
import { forUpdate, pageSchema, searchSchema } from '../../../validators.js';

export const userListSchema = pageSchema.extend({ q: searchSchema });
export const updateUserSchema = forUpdate(
  z.strictObject({ status: z.enum(UserStatus), roles: z.array(z.enum(['USER', 'ADMIN'])).min(1) })
);

export type UserList = z.infer<typeof userListSchema>;
export type UserChanges = z.infer<typeof updateUserSchema>;
