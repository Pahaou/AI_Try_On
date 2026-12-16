import { Prisma, type ContentStatus } from '@prisma/client';
import { prisma } from '../../db.js';
import type { ReviewContent } from './validators.js';

const reviewSelect = {
  id: true,
  rating: true,
  body: true,
  createdAt: true,
  user: { select: { name: true } }
} satisfies Prisma.ReviewSelect;

const ownReviewSelect = {
  id: true,
  rating: true,
  body: true,
  status: true,
  createdAt: true,
  product: { select: { id: true, name: true, slug: true } }
} satisfies Prisma.ReviewSelect;

const newestFirst = [{ createdAt: 'desc' }, { id: 'asc' }] satisfies Prisma.ReviewOrderByWithRelationInput[];

export const findPublished = (productId: string, page: number, limit: number) => {
  const where = { productId, status: 'PUBLISHED' } satisfies Prisma.ReviewWhereInput;
  return prisma.$transaction([
    prisma.review.findMany({ where, orderBy: newestFirst, skip: (page - 1) * limit, take: limit, select: reviewSelect }),
    prisma.review.aggregate({ where, _avg: { rating: true }, _count: true })
  ]);
};

export const findOwn = (userId: string) =>
  prisma.review.findMany({ where: { userId }, orderBy: newestFirst, select: ownReviewSelect });

/** Trả null khi người này đã đánh giá sản phẩm, kể cả khi gửi hai lần cùng lúc. */
export async function createReview(userId: string, productId: string, content: ReviewContent) {
  try {
    return await prisma.review.create({ data: { userId, productId, ...content }, select: ownReviewSelect });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
    throw error;
  }
}

/** Nội dung đã sửa phải được duyệt lại. */
export async function updateReview(id: string, userId: string, content: ReviewContent) {
  const { count } = await prisma.review.updateMany({ where: { id, userId }, data: { ...content, status: 'PENDING' } });
  return count > 0;
}

export async function deleteReview(id: string, userId: string) {
  return (await prisma.review.deleteMany({ where: { id, userId } })).count > 0;
}

export const findByStatus = (status: ContentStatus, page: number, limit: number) =>
  prisma.$transaction([
    prisma.review.findMany({
      where: { status },
      orderBy: newestFirst,
      skip: (page - 1) * limit,
      take: limit,
      select: { ...ownReviewSelect, user: { select: { id: true, name: true } } }
    }),
    prisma.review.count({ where: { status } })
  ]);

export async function setStatus(id: string, status: ContentStatus) {
  return (await prisma.review.updateMany({ where: { id }, data: { status } })).count > 0;
}
