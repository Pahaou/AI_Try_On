import { prisma } from '../../../db.js';

const TOP = 5;

export const countTotals = () =>
  prisma.$transaction([
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.product.count({ where: { status: 'ACTIVE', deletedAt: null } }),
    prisma.review.count({ where: { status: 'PENDING' } }),
    prisma.post.count({ where: { kind: 'COMMUNITY', status: 'PENDING', deletedAt: null } })
  ]);

export const countTryOns = (from: Date) =>
  prisma.tryOnSession.groupBy({ by: ['status'], where: { createdAt: { gte: from } }, _count: true });

/** Gồm cả lần thử thất bại, vì người dùng vẫn quan tâm tới màu đó. */
export async function findTopProducts(from: Date) {
  const rows = await prisma.tryOnSession.groupBy({
    by: ['productId'],
    where: { createdAt: { gte: from } },
    _count: { productId: true },
    orderBy: [{ _count: { productId: 'desc' } }, { productId: 'asc' }],
    take: TOP
  });
  const products = await prisma.product.findMany({
    where: { id: { in: rows.map(({ productId }) => productId) } },
    select: { id: true, name: true }
  });
  return rows.map(({ productId, _count }) => ({ ...products.find(({ id }) => id === productId)!, count: _count.productId }));
}

export async function findTopShades(from: Date) {
  const rows = await prisma.tryOnSession.groupBy({
    by: ['shadeId'],
    where: { createdAt: { gte: from } },
    _count: { shadeId: true },
    orderBy: [{ _count: { shadeId: 'desc' } }, { shadeId: 'asc' }],
    take: TOP
  });
  const shades = await prisma.productShade.findMany({
    where: { id: { in: rows.map(({ shadeId }) => shadeId) } },
    select: { id: true, name: true, hexColor: true, product: { select: { name: true } } }
  });
  return rows.map(({ shadeId, _count }) => {
    const { product, ...shade } = shades.find(({ id }) => id === shadeId)!;
    return { ...shade, productName: product.name, count: _count.shadeId };
  });
}
