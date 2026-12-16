import { HttpError } from '../../middleware/error.js';
import type { RecordKey } from '../../validators.js';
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
  const items = rows.map(({ body, status: _status, ...post }) => ({ ...post, excerpt: toExcerpt(body) }));
  return { items, page, limit, total };
}

export async function listForAdmin(page: number, limit: number) {
  const [rows, total] = await repository.findArticles(false, page, limit);
  return { items: rows.map(({ body: _body, ...post }) => post), page, limit, total };
}

export async function findPublished(key: RecordKey) {
  const article = await repository.findPublished(key);
  return article && { ...article, kind: 'ARTICLE' };
}

export async function getForAdmin(id: string) {
  const article = await repository.findArticle(id);
  if (!article) throw postNotFound();
  return article;
}
