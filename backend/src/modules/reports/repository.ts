import { Prisma, type ReportStatus } from '@prisma/client';
import { prisma } from '../../db.js';
import { visiblePost } from '../community/repository.js';
import type { ReportInput } from './validators.js';

/** Id người viết nội dung, undefined khi nội dung không hiện công khai. */
export async function findAuthorId(target: ReportInput) {
  if ('postId' in target) {
    const post = await prisma.post.findFirst({ where: { ...visiblePost, id: target.postId }, select: { authorId: true } });
    return post?.authorId;
  }
  const select = { userId: true };
  const content =
    'commentId' in target
      ? await prisma.comment.findFirst({ where: { id: target.commentId, status: 'PUBLISHED', post: visiblePost }, select })
      : await prisma.review.findFirst({ where: { id: target.reviewId, status: 'PUBLISHED' }, select });
  return content?.userId;
}

/** Trả false khi người này đã báo cáo nội dung đó. */
export async function createReport(reporterId: string, data: ReportInput) {
  try {
    await prisma.report.create({ data: { ...data, reporterId } });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return false;
    throw error;
  }
}

const name = { select: { name: true } };
const reportSelect = {
  id: true,
  reason: true,
  createdAt: true,
  reporter: name,
  post: { select: { id: true, title: true, body: true, imageStorageKey: true, status: true, author: name } },
  comment: { select: { id: true, body: true, status: true, postId: true, user: name } },
  review: { select: { id: true, body: true, rating: true, status: true, user: name, product: { select: { slug: true } } } }
} satisfies Prisma.ReportSelect;

export type ReportRecord = Prisma.ReportGetPayload<{ select: typeof reportSelect }>;

/** Bỏ qua báo cáo về bài mà người đăng đã tự xóa. */
const actionable = {
  OR: [{ post: { deletedAt: null } }, { comment: { post: { deletedAt: null } } }, { reviewId: { not: null } }]
} satisfies Prisma.ReportWhereInput;

export const countOpen = () => prisma.report.count({ where: { ...actionable, status: 'OPEN' } });

export const findReports = (status: ReportStatus, page: number, limit: number) => {
  const where = { ...actionable, status };
  return prisma.$transaction([
    prisma.report.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: reportSelect
    }),
    prisma.report.count({ where })
  ]);
};

export const findOpenReport = (id: string) =>
  prisma.report.findFirst({ where: { id, status: 'OPEN' }, select: { postId: true, commentId: true, reviewId: true } });

export const closeReports = (where: Prisma.ReportWhereInput, status: ReportStatus) =>
  prisma.report.updateMany({ where: { ...where, status: 'OPEN' }, data: { status } });
