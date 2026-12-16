import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import type { ProductQuery } from './validators.js';

const namedSelect = { id: true, name: true, slug: true } as const;

const productSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  tryOnType: true,
  category: { select: namedSelect },
  brand: { select: namedSelect },
  shades: {
    where: { isActive: true },
    orderBy: { code: 'asc' },
    select: { id: true, code: true, name: true, hexColor: true, finish: true, coverage: true }
  },
  images: {
    where: { visibility: 'PUBLIC' },
    orderBy: { sortOrder: 'asc' },
    select: { id: true, shadeId: true, storageKey: true }
  }
} satisfies Prisma.ProductSelect;

const productDetailSelect = {
  ...productSelect,
  usageInstructions: true,
  ingredients: { orderBy: { position: 'asc' }, select: { ingredient: { select: { id: true, name: true } } } }
} satisfies Prisma.ProductSelect;

export type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

export const publicProduct = { status: 'ACTIVE', deletedAt: null } satisfies Prisma.ProductWhereInput;

export const findCategories = () => prisma.category.findMany({ orderBy: { name: 'asc' }, select: namedSelect });

export const findBrands = () => prisma.brand.findMany({ orderBy: { name: 'asc' }, select: namedSelect });

export function findProducts({ q, categoryId, brandId, tryOnType, page, limit }: ProductQuery) {
  const where: Prisma.ProductWhereInput = {
    ...publicProduct,
    categoryId,
    brandId,
    tryOnType,
    name: q ? { contains: q, mode: 'insensitive' } : undefined
  };
  return prisma.$transaction([
    prisma.product.findMany({
      where,
      // id giữ thứ tự ổn định giữa các trang khi createdAt trùng nhau
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: productSelect
    }),
    prisma.product.count({ where })
  ]);
}

export const findProduct = (id: string) =>
  prisma.product.findFirst({ where: { ...publicProduct, id }, select: productDetailSelect });
