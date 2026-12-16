import { prisma } from '../../db.js';
import { productSelect, publicProduct } from '../catalog/repository.js';

const visible = (userId: string) => ({ userId, product: publicProduct });

export const findFavorites = (userId: string, page: number, limit: number) =>
  prisma.$transaction([
    prisma.favorite.findMany({
      where: visible(userId),
      orderBy: [{ createdAt: 'desc' }, { productId: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: { product: { select: productSelect } }
    }),
    prisma.favorite.count({ where: visible(userId) })
  ]);

export const findFavoriteIds = (userId: string) =>
  prisma.favorite.findMany({ where: visible(userId), select: { productId: true } });

export const addFavorite = (userId: string, productId: string) =>
  prisma.favorite.upsert({ where: { userId_productId: { userId, productId } }, update: {}, create: { userId, productId } });

export const removeFavorite = (userId: string, productId: string) =>
  prisma.favorite.deleteMany({ where: { userId, productId } });
