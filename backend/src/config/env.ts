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
    CLOUDINARY_CLOUD_NAME: z.string().default('')
  })
  .safeParse(process.env);

if (!result.success) {
  throw new Error(`Biến môi trường không hợp lệ:\n${z.prettifyError(result.error)}`);
}

export const env = result.data;
