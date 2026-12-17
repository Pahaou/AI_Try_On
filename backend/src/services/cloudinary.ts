import { createHash, randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from '../middleware/error.js';

/** upload: ai có địa chỉ cũng xem được. authenticated: chỉ xem qua địa chỉ có chữ ký và hạn dùng. */
export type Access = 'upload' | 'authenticated';

const VIEW_SECONDS = 5 * 60;
const TIMEOUT_MS = 60_000;

const now = () => Math.floor(Date.now() / 1000);
const endpoint = (action: string) => `${env.CLOUDINARY_API_URL}/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/${action}`;

/** https://cloudinary.com/documentation/authentication_signatures */
export const sign = (params: Record<string, string>, secret: string) =>
  createHash('sha1')
    .update(Object.keys(params).sort().map((name) => `${name}=${params[name]}`).join('&') + secret)
    .digest('hex');

function signed(params: Record<string, string>) {
  if (!env.CLOUDINARY_CLOUD_NAME || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET) {
    throw new HttpError(503, 'STORAGE_UNAVAILABLE', 'Cửa hàng chưa bật tính năng lưu ảnh');
  }
  const all = { ...params, timestamp: String(now()) };
  return { ...all, api_key: env.CLOUDINARY_API_KEY, signature: sign(all, env.CLOUDINARY_API_SECRET) };
}

async function send(url: string, init?: RequestInit) {
  try {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) return response;
    console.error('Cloudinary từ chối', response.status, await response.text());
  } catch (error) {
    console.error('Không gọi được Cloudinary', error);
  }
  throw new HttpError(502, 'STORAGE_FAILED', 'Kho ảnh đang gặp sự cố. Hãy thử lại sau');
}

function post(action: string, params: Record<string, string>, file?: Buffer) {
  const form = new FormData();
  for (const [name, value] of Object.entries(signed(params))) form.set(name, value);
  if (file) form.set('file', new Blob([new Uint8Array(file)]));
  return send(endpoint(action), { method: 'POST', body: form });
}

/** Mọi ảnh được đổi sang JPEG, để địa chỉ xem ảnh riêng tư luôn biết trước định dạng. */
export const uploadImage = (file: Buffer, key: string, type: Access) => post('upload', { public_id: key, type, format: 'jpg' }, file);

/** Ảnh không còn trên Cloudinary cũng coi là xóa xong, để chạy lại được. */
export const destroyImage = (key: string, type: Access) => post('destroy', { public_id: key, type, invalidate: 'true' });

/** Địa chỉ xem ảnh riêng tư, hết hạn sau 5 phút. */
export const privateImageUrl = (key: string) => {
  const params = signed({ public_id: key, type: 'authenticated', format: 'jpg', expires_at: String(now() + VIEW_SECONDS) });
  return `${endpoint('download')}?${new URLSearchParams(params)}`;
};

export const readPrivateImage = async (key: string) => Buffer.from(await (await send(privateImageUrl(key))).arrayBuffer());

export const publicImageUrl = (key: string) =>
  `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/c_limit,w_1600/f_auto,q_auto/${key}`;

export const withImageUrl = <T extends { imageStorageKey: string | null }>({ imageStorageKey, ...row }: T) => ({
  ...row,
  imageUrl: imageStorageKey && publicImageUrl(imageStorageKey)
});

/** Đặt hoặc thay ảnh công khai. Mỗi ảnh có khóa mới, nên trình duyệt không hiện lại ảnh cũ trong bộ nhớ đệm. */
export async function replaceImage(folder: string, image: Buffer, previous: string | null, save: (key: string) => Promise<unknown>) {
  const key = `${folder}/${randomUUID()}`;
  await uploadImage(image, key, 'upload');
  await save(key);
  // Ảnh mới đã hiện; không xóa được ảnh cũ thì chỉ ghi log (trong send), không báo lỗi cho người dùng
  if (previous) await destroyImage(previous, 'upload').catch(() => {});
}
