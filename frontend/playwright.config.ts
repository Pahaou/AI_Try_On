import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';
import { CAMERA_FILE, OUTPUT_DIR } from './e2e/fixtures';

const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.DATABASE_URL) throw new Error('Cần DATABASE_URL trong .env để chạy E2E');

// Database và cổng riêng, để không đụng dữ liệu và server đang dùng khi phát triển
const databaseUrl = new URL(process.env.DATABASE_URL);
databaseUrl.pathname += '_e2e';
const env = { DATABASE_URL: databaseUrl.href, BACKEND_PORT: '3100', FRONTEND_PORT: '5273' };
const baseURL = 'http://localhost:5273';

export default defineConfig({
  testDir: 'e2e',
  outputDir: `${OUTPUT_DIR}/results`,
  globalSetup: './e2e/global-setup.ts',
  // MediaPipe dùng nhiều CPU, chạy song song làm kết quả chập chờn
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 30_000 },
  use: {
    baseURL,
    channel: 'chrome',
    launchOptions: {
      args: ['--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${CAMERA_FILE}`]
    }
  },
  webServer: [
    {
      command: 'npm run db:deploy --prefix ../backend && npm run dev --prefix ../backend',
      url: 'http://localhost:3100/api/v1/health',
      env,
      timeout: 120_000
    },
    { command: 'npm run dev', url: baseURL, env, timeout: 120_000 }
  ]
});
