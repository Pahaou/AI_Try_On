import { defineConfig } from 'vitest/config';
import { env } from './src/config/env.js';

// Test chạy trên database riêng có hậu tố _test, bị xóa và tạo lại mỗi lần chạy.
const testUrl = new URL(env.DATABASE_URL);
testUrl.pathname += '_test';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: 'tests/global-setup.ts',
    env: { DATABASE_URL: testUrl.href, CLOUDINARY_CLOUD_NAME: 'test-cloud', APP_URL: 'https://shop.test' },
    // Các file test dùng chung một database
    fileParallelism: false
  }
});
