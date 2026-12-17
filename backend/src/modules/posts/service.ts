import { HttpError } from '../../middleware/error.js';
import { destroyImage, replaceImage, withImageUrl } from '../../services/cloudinary.js';
import type { RecordKey } from '../../validators.js';
import { purgeNow } from '../media/service.js';
import * as repository from './repository.js';

const EXCERPT_LENGTH = 160;

/** Đoạn mở đầu, cắt ở ranh giới từ. */
export function toExcerpt(body: string) {
  const text = body.replace(/\s+/g, ' ');
  if (text.length <= EXCERPT_LENGTH) return text;
  const cut = text.slice(0, EXCERPT_LENGTH);
  return `${cut.slice(0, cut.lastIndexOf(' ') + 1 || EXCERPT_LENGTH).trimEnd()}…`;
}

export const postNotFound = () => new HttpError(404, 'NOT_FOUND', 'Không tìm thấy bài viết');

export async function listPublished(page: number, limit: number) {
  const [rows, total] = await repository.findArticles(true, page, limit);
  const items = rows.map(({ body, status: _status, ...post }) => ({ ...withImageUrl(post), excerpt: toExcerpt(body) }));
  return { items, page, limit, total };
}

export async function listForAdmin(page: number, limit: number) {
  const [rows, total] = await repository.findArticles(false, page, limit);
  return { items: rows.map(({ body: _body, imageStorageKey: _key, ...post }) => post), page, limit, total };
}

export async function findPublished(key: RecordKey) {
  const article = await repository.findPublished(key);
  return article && { ...withImageUrl(article), kind: 'ARTICLE' };
}

async function requireArticle(id: string) {
  const article = await repository.findArticle(id);
  if (!article) throw postNotFound();
  return article;
}

export const getForAdmin = async (id: string) => withImageUrl(await requireArticle(id));

export async function setImage(id: string, image: Buffer) {
  const { imageStorageKey } = await requireArticle(id);
  await replaceImage('posts', image, imageStorageKey, (key) => repository.setArticleImage(id, key));
}

export async function removeImage(id: string) {
  const { imageStorageKey } = await requireArticle(id);
  if (!imageStorageKey) return;
  await destroyImage(imageStorageKey, 'upload');
  await repository.setArticleImage(id, null);
}

export async function deleteArticle(id: string) {
  const deletedAt = new Date();
  await repository.deleteArticle(id, deletedAt);
  purgeNow(deletedAt);
}
