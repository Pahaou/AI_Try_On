import { randomUUID } from 'node:crypto';
import { HttpError } from '../../middleware/error.js';
import { privateImageUrl, readPrivateImage, uploadImage } from '../../services/cloudinary.js';
import { purgeNow } from '../media/service.js';
import * as repository from './repository.js';
import type { FinishSession } from './validators.js';

const HOUR = 60 * 60_000;
/** Phải khớp với thời hạn ghi trong hộp đồng ý. */
const INPUT_RETENTION_MS = 30 * 24 * HOUR;

const fromNow = (ms: number) => new Date(Date.now() + ms);
const assertFound = (found: boolean, what: string) => {
  if (!found) throw new HttpError(404, 'NOT_FOUND', `Không tìm thấy ${what}`);
};

export async function createSession(shadeId: string, userId?: string) {
  const shade = await repository.findTryableShade(shadeId);
  if (!shade) throw new HttpError(404, 'NOT_FOUND', 'Màu này không còn bán hoặc chưa hỗ trợ thử ảo');
  return repository.createSession(shade.id, shade.productId, userId);
}

export async function finishSession(id: string, userId: string | null, outcome: FinishSession) {
  if ((await repository.finishSession(id, userId, outcome)) > 0) return;
  assertFound(await repository.sessionExists(id, userId), 'phiên thử');
  throw new HttpError(409, 'CONFLICT', 'Phiên thử đã kết thúc');
}

export async function saveResult(sessionId: string, userId: string, image: Buffer, intensity: number, consentVersion: string) {
  const id = randomUUID();
  const outputStorageKey = `tryon/${sessionId}/${id}`;
  assertFound(await repository.createHiddenResult(sessionId, userId, { id, outputStorageKey, intensity, consentVersion }), 'phiên thử');
  await uploadImage(image, outputStorageKey, 'authenticated');
  assertFound(await repository.revealResult(id), 'phiên thử');
  return { id };
}

export async function saveInput(sessionId: string, userId: string, image: Buffer, consentVersion: string) {
  const key = `tryon/${sessionId}/input`;
  // Ghi dòng trước, hạn ngắn: hỏng giữa chừng thì tác vụ dọn ảnh sẽ xóa
  assertFound(await repository.setInput(sessionId, userId, key, fromNow(HOUR), consentVersion), 'kết quả đã lưu của phiên thử');
  try {
    await uploadImage(image, key, 'authenticated');
  } catch (error) {
    await repository.setInputExpiry(sessionId, userId, new Date());
    throw error;
  }
  assertFound(await repository.setInputExpiry(sessionId, userId, fromNow(INPUT_RETENTION_MS)), 'phiên thử');
}

export async function listSessions(userId: string, page: number, limit: number) {
  const [rows, total] = await repository.findSessions(userId, page, limit);
  return { items: rows.map(({ _count, ...session }) => ({ ...session, savedCount: _count.results })), page, limit, total };
}

export async function listResults(userId: string, page: number, limit: number) {
  const [rows, total] = await repository.findResults(userId, page, limit);
  const items = rows.map(({ outputStorageKey, session: { inputStorageKey, inputExpiresAt, product, shade }, ...result }) => {
    const hasInput = inputStorageKey !== null && inputExpiresAt! > new Date();
    return {
      ...result,
      product,
      shade,
      imageUrl: privateImageUrl(outputStorageKey),
      input: hasInput ? { imageUrl: privateImageUrl(inputStorageKey), expiresAt: inputExpiresAt } : null
    };
  });
  return { items, page, limit, total };
}

/** Nội dung ảnh kết quả của chính người này, để tạo bản sao công khai khi chia sẻ. */
export async function readResult(id: string, userId: string) {
  const key = await repository.findResultKey(id, userId);
  if (!key) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy ảnh đã lưu');
  return readPrivateImage(key);
}

export async function deleteResult(id: string, userId: string) {
  const deletedAt = new Date();
  assertFound(await repository.deleteResult(id, userId, deletedAt), 'ảnh đã lưu');
  purgeNow(deletedAt);
}

export async function deleteSession(id: string, userId: string) {
  const deletedAt = new Date();
  assertFound(await repository.deleteSessions(userId, deletedAt, id), 'phiên thử');
  purgeNow(deletedAt);
}

export async function deleteHistory(userId: string) {
  const deletedAt = new Date();
  await repository.deleteSessions(userId, deletedAt);
  purgeNow(deletedAt);
}
