import { fileURLToPath } from 'node:url';
import type { BrowserContext } from '@playwright/test';

export const OUTPUT_DIR = fileURLToPath(new URL('.output', import.meta.url));
export const FACE_FILE = `${OUTPUT_DIR}/face.jpg`;
export const CAMERA_FILE = `${OUTPUT_DIR}/camera.mjpeg`;
/** Xem fake-cloudinary.mjs. */
export const CLOUDINARY = 'http://localhost:3200';

/** Ảnh công khai nằm ở res.cloudinary.com; trong test thì lấy từ Cloudinary giả. */
export const showPublicImages = (context: BrowserContext) =>
  context.route('https://res.cloudinary.com/**', async (route) => {
    const id = new URL(route.request().url()).pathname.split('/').slice(-2).join('/');
    await route.fulfill({ response: await route.fetch({ url: `${CLOUDINARY}/download?type=upload&public_id=${id}` }) });
  });

/** Chỉ tồn tại trong database _e2e. */
export const ADMIN = { email: 'admin@e2e.test', password: 'admin-password' };
