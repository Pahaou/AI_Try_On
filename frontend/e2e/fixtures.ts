import { fileURLToPath } from 'node:url';

export const OUTPUT_DIR = fileURLToPath(new URL('.output', import.meta.url));
export const FACE_FILE = `${OUTPUT_DIR}/face.jpg`;
export const CAMERA_FILE = `${OUTPUT_DIR}/camera.mjpeg`;
/** Chỉ tồn tại trong database _e2e. */
export const ADMIN = { email: 'admin@e2e.test', password: 'admin-password' };
