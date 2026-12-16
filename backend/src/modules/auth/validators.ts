import { z } from 'zod';

const email = z.string().trim().toLowerCase().max(320).pipe(z.email());
// NFC: cùng một mật khẩu có dấu, gõ bằng hai bộ gõ khác nhau, phải cho cùng kết quả
const password = z.string().max(128).normalize('NFC');
const newPassword = z.string().min(8).max(128).normalize('NFC');
const name = z.string().trim().min(1).max(120).regex(/^[^\0]*$/);

export const registerSchema = z.strictObject({ email, password: newPassword, name });
export const loginSchema = z.strictObject({ email, password });
export const forgotPasswordSchema = z.strictObject({ email });
export const resetPasswordSchema = z.strictObject({ token: z.string().max(100), password: newPassword });
export const updateProfileSchema = z.strictObject({ name });
export const changePasswordSchema = z.strictObject({ currentPassword: password, newPassword });
export const deleteAccountSchema = z.strictObject({ password });

export type Registration = z.infer<typeof registerSchema>;
