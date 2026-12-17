// Các bước build trên Vercel. Migration chỉ chạy khi triển khai bản chính thức, không chạy cho bản xem thử.
import { execSync } from 'node:child_process';

const run = (command, env = {}) => execSync(command, { stdio: 'inherit', env: { ...process.env, ...env } });

run('npm run db:generate --workspace backend');
run('npm run build --workspace backend');
if (process.env.VERCEL_ENV === 'production') {
  // Migration cần kết nối trực tiếp, vì khóa của Prisma không dùng được qua bộ gộp kết nối
  run('npm run db:deploy --workspace backend', { DATABASE_URL: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
}
run('npm run build --workspace frontend');
