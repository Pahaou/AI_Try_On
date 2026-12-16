import type { ContentStatus } from '@prisma/client';
import { HttpError } from '../../middleware/error.js';
import { requireProduct } from '../catalog/service.js';
import type { ProductKey } from '../catalog/validators.js';
import * as repository from './repository.js';
import type { ReviewContent } from './validators.js';

const assertFound = (found: boolean) => {
  if (!found) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy đánh giá');
};

export async function listPublished(key: ProductKey, page: number, limit: number) {
  const { id } = await requireProduct(key);
  const [rows, { _avg, _count }] = await repository.findPublished(id, page, limit);
  const items = rows.map(({ user, ...review }) => ({ ...review, authorName: user.name }));
  return { items, page, limit, total: _count, averageRating: _avg.rating };
}

export const listOwn = repository.findOwn;

export async function createReview(userId: string, productId: string, content: ReviewContent) {
  await requireProduct({ id: productId });
  const review = await repository.createReview(userId, productId, content);
  if (!review) throw new HttpError(409, 'CONFLICT', 'Bạn đã đánh giá sản phẩm này');
  return review;
}

// Đánh giá của người khác cũng trả 404, để không lộ sự tồn tại
export const updateReview = async (id: string, userId: string, content: ReviewContent) =>
  assertFound(await repository.updateReview(id, userId, content));

export const deleteReview = async (id: string, userId: string) => assertFound(await repository.deleteReview(id, userId));

export async function listForModeration(status: ContentStatus, page: number, limit: number) {
  const [items, total] = await repository.findByStatus(status, page, limit);
  return { items, page, limit, total };
}

export const moderate = async (id: string, status: ContentStatus) => assertFound(await repository.setStatus(id, status));
