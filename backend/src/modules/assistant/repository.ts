import { prisma } from '../../db.js';
import { productSelect, publicProduct } from '../catalog/repository.js';

export const findCatalog = (limit: number) =>
  prisma.product.findMany({
    where: publicProduct,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    take: limit,
    select: {
      ...productSelect,
      usageInstructions: true,
      ingredients: { orderBy: { position: 'asc' }, select: { ingredient: { select: { name: true } } } }
    }
  });
