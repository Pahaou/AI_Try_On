import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import type { RecordKey } from '../../validators.js';
import type { ArticleInput } from './validators.js';

const article = { kind: 'ARTICLE', deletedAt: null } satisfies Prisma.PostWhereInput;
const articleSelect = { id: true, title: true, slug: true, body: true, imageStorageKey: true, createdAt: true } satisfies Prisma.PostSelect;

export const findArticles = (publishedOnly: boolean, page: number, limit: number) => {
  const where: Prisma.PostWhereInput = { ...article, status: publishedOnly ? 'PUBLISHED' : undefined };
  return prisma.$transaction([
    prisma.post.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: { ...articleSelect, status: true }
    }),
    prisma.post.count({ where })
  ]);
};

export const findPublished = (key: RecordKey) =>
  prisma.post.findFirst({ where: { ...article, ...key, status: 'PUBLISHED' }, select: articleSelect });

export const findArticle = (id: string) =>
  prisma.post.findFirst({ where: { ...article, id }, select: { ...articleSelect, status: true } });

export const createArticle = (authorId: string, data: ArticleInput) =>
  prisma.post.create({ data: { ...data, authorId, kind: 'ARTICLE' }, select: { id: true } });

export const updateArticle = (id: string, data: Partial<ArticleInput>) =>
  prisma.post.update({ where: { ...article, id }, data, select: { id: true } });

export const setArticleImage = (id: string, imageStorageKey: string | null) =>
  prisma.post.update({ where: { ...article, id }, data: { imageStorageKey }, select: { id: true } });

/** Bỏ slug để bài khác dùng lại được đường dẫn. */
export const deleteArticle = (id: string, deletedAt: Date) =>
  prisma.post.update({ where: { ...article, id }, data: { deletedAt, slug: null }, select: { id: true } });
