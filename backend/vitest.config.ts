import { defineConfig } from 'vitest/config';
import { env } from './src/config/env.js';

// Test chạy trên database riêng có hậu tố _test, bị xóa và tạo lại mỗi lần chạy.
const testUrl = new URL(env.DATABASE_URL);
testUrl.pathname += '_test';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: 'tests/global-setup.ts',
    env: {
      DATABASE_URL: testUrl.href,
      APP_URL: 'https://shop.test',
      // Không bao giờ gọi Cloudinary thật bằng khóa trong .env
      CLOUDINARY_API_URL: 'http://cloudinary.invalid',
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
      GEMINI_API_KEY: 'gemini-test-key',
      CRON_SECRET: 'cron-test-secret-1234'
    },
    // Các file test dùng chung một database
    fileParallelism: false
  }
});
