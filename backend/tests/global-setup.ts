import { execSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import { env } from '../src/config/env.js';

export default async function setup() {
  const testUrl = new URL(env.DATABASE_URL);
  testUrl.pathname += '_test';

  const admin = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${testUrl.pathname.slice(1)}" WITH (FORCE)`);
  await admin.$disconnect();

  // Chạy hai lần để bảo đảm migration và seed lặp lại được.
  for (let run = 0; run < 2; run++) {
    execSync('npm run db:deploy', {
      env: { ...process.env, DATABASE_URL: testUrl.href, ADMIN_EMAIL: 'admin@example.test', ADMIN_PASSWORD: 'admin-password' },
      stdio: 'pipe'
    });
  }
}
