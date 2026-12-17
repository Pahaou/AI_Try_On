import type { Prisma } from '@prisma/client';
import { prisma } from '../../db.js';
import type { RecordKey } from '../../validators.js';
import type { ProductQuery } from './validators.js';

const namedSelect = { id: true, name: true, slug: true } as const;

export const productSelect = {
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
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, shadeId: true, storageKey: true }
  }
} satisfies Prisma.ProductSelect;

const productDetailSelect = {
  ...productSelect,
  usageInstructions: true,
  ingredients: { orderBy: { position: 'asc' }, select: { ingredient: { select: { id: true, name: true } } } },
  variants: {
    where: { isActive: true, OR: [{ shadeId: null }, { shade: { isActive: true } }] },
    orderBy: { sku: 'asc' },
    select: { id: true, shadeId: true, sku: true, sizeLabel: true, price: true, stock: true }
  }
} satisfies Prisma.ProductSelect;

export type ProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

export const publicProduct = { status: 'ACTIVE', deletedAt: null } satisfies Prisma.ProductWhereInput;

const ORDER_BY = {
  newest: { createdAt: 'desc' },
  price_asc: { price: 'asc' },
  price_desc: { price: 'desc' }
} satisfies Record<ProductQuery['sort'], Prisma.ProductOrderByWithRelationInput>;

const hasPublicProduct = { products: { some: publicProduct } };

/** Chỉ danh mục có sản phẩm đang bán, trực tiếp hoặc qua danh mục con. */
export const findCategories = () =>
  prisma.category.findMany({
    where: { OR: [hasPublicProduct, { children: { some: hasPublicProduct } }] },
    orderBy: { name: 'asc' },
    select: { ...namedSelect, imageStorageKey: true }
  });

export const findBrands = () =>
  prisma.brand.findMany({ where: hasPublicProduct, orderBy: { name: 'asc' }, select: namedSelect });

/**
 * Sản phẩm có tên, thương hiệu hoặc danh mục chứa đủ mọi từ khóa, không phân biệt dấu và hoa thường.
 * shortcut: quét cả bảng và trả mọi id khớp, chuyển sang chỉ mục trigram khi catalog vượt vài nghìn sản phẩm
 */
export async function searchProductIds(q: string) {
  const words = q.split(/\s+/);
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p.id FROM products p
    JOIN brands b ON b.id = p.brand_id
    JOIN categories c ON c.id = p.category_id
    WHERE NOT EXISTS (
      SELECT 1 FROM unnest(${words}::text[]) AS word
      WHERE strpos(lower(unaccent(concat_ws(' ', p.name, b.name, c.name))), lower(unaccent(word))) = 0
    )`;
  return rows.map(({ id }) => id);
}

export async function findProducts({ q, categoryId, brandId, tryOnType, tryOn, featured, sort, page, limit }: ProductQuery) {
  const where: Prisma.ProductWhereInput = {
    ...publicProduct,
    category: categoryId ? { OR: [{ id: categoryId }, { parentId: categoryId }] } : undefined,
    brandId,
    tryOnType,
    NOT: tryOn === undefined ? undefined : { tryOnType: tryOn ? null : { not: null } },
    isFeatured: featured,
    id: q ? { in: await searchProductIds(q) } : undefined
  };
  return prisma.$transaction([
    prisma.product.findMany({
      where,
      // id giữ thứ tự ổn định giữa các trang khi giá trị sắp xếp trùng nhau
      orderBy: [ORDER_BY[sort], { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: productSelect
    }),
    prisma.product.count({ where })
  ]);
}

export const findProduct = (key: RecordKey) =>
  prisma.product.findFirst({ where: { ...publicProduct, ...key }, select: productDetailSelect });
