import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

// Biến đã có sẵn trong môi trường được ưu tiên hơn file .env.
const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const result = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    BACKEND_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    // Địa chỉ người dùng mở website, dùng để tạo liên kết trong email
    APP_URL: z.url({ protocol: /^https?$/ }).transform((url) => url.replace(/\/+$/, '')).default('http://localhost:5173'),
    JWT_ACCESS_SECRET: z.string().min(32),
    // Bỏ trống thì website vẫn chạy, chỉ không gửi được email đặt lại mật khẩu
    SMTP_URL: z.union([z.literal(''), z.url({ protocol: /^smtps?$/ })]).default(''),
    MAIL_FROM: z.string().min(1).default('Mai Beauty <no-reply@localhost>'),
    // Bỏ trống thì website vẫn chạy, chỉ không lưu được ảnh
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
    // Cloudinary có máy chủ riêng theo vùng; test trỏ vào máy chủ giả
    CLOUDINARY_API_URL: z.url({ protocol: /^https?$/ }).default('https://api.cloudinary.com'),
    // Bỏ trống thì website vẫn chạy, chỉ không có trợ lý tư vấn
    GEMINI_API_KEY: z.string().default(''),
    // Chỉ dùng trên Vercel, nơi không có tiến trình chạy liên tục để tự dọn ảnh. Bỏ trống thì endpoint dọn ảnh bị tắt
    CRON_SECRET: z.union([z.literal(''), z.string().min(16)]).default('')
  })
  .safeParse(process.env);

if (!result.success) {
  throw new Error(`Biến môi trường không hợp lệ:\n${z.prettifyError(result.error)}`);
}

export const env = result.data;
