import { waitUntil } from '@vercel/functions';
import { destroyImage } from '../../services/cloudinary.js';
import * as repository from './repository.js';

const HOUR = 60 * 60_000;

/** Một ảnh lỗi không được chặn các ảnh còn lại. */
async function each<T>(items: T[], remove: (item: T) => Promise<unknown>) {
  for (const item of items) await remove(item).catch((error) => console.error('Chưa xóa được ảnh, sẽ thử lại', error));
}

async function purge(deletedAt: repository.DeletedAt) {
  await each(await repository.findResults(deletedAt), async ({ id, outputStorageKey }) => {
    await destroyImage(outputStorageKey, 'authenticated');
    await repository.deleteResult(id);
  });
  await each(await repository.findInputs(deletedAt), async ({ id, inputStorageKey }) => {
    await destroyImage(inputStorageKey!, 'authenticated');
    await repository.clearInput(id);
  });
  await repository.deleteEmptySessions(deletedAt);
  await each(await repository.findPostImages(deletedAt), async ({ id, imageStorageKey }) => {
    await destroyImage(imageStorageKey!, 'upload');
    await repository.clearPostImage(id);
  });
}

/** Xóa ngay ảnh của những dòng vừa được đánh dấu bằng `deletedAt`. Lỗi thì tác vụ mỗi giờ làm lại. */
export const purgeNow = (deletedAt: Date) =>
  // Vercel dừng hàm ngay sau khi trả lời, trừ khi được báo là còn việc. Ở nơi khác thì waitUntil không làm gì
  waitUntil(purge(deletedAt).catch(console.error));

/**
 * Dọn mọi ảnh đã xóa hoặc hết hạn mà lần trước chưa dọn được.
 * Chờ một giờ, vì dòng đang tải ảnh lên cũng tạm mang dấu đã xóa.
 */
export const cleanUpMedia = () => purge({ lte: new Date(Date.now() - HOUR) });
