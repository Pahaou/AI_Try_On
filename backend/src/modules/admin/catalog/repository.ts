import type { Prisma } from '@prisma/client';
import { prisma } from '../../../db.js';
import { searchProductIds } from '../../catalog/repository.js';
import type { BrandInput, CategoryInput, ImageInput, ProductInput, ProductList, ShadeInput, VariantInput } from './validators.js';

// ---------- Sản phẩm ----------

/** Ảnh đầu tiên là ảnh đại diện. */
const imageOrder = { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } satisfies Prisma.Product$imagesArgs;

export async function findProducts({ q, status, page, limit }: ProductList) {
  const where = {
    deletedAt: null,
    status,
    id: q ? { in: await searchProductIds(q) } : undefined
  } satisfies Prisma.ProductWhereInput;
  return prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        price: true,
        status: true,
        isFeatured: true,
        category: { select: { name: true } },
        brand: { select: { name: true } },
        images: { ...imageOrder, take: 1, select: { storageKey: true } },
        _count: { select: { shades: true, variants: true } }
      }
    }),
    prisma.product.count({ where })
  ]);
}

export const findProduct = (id: string) =>
  prisma.product.findFirst({
    where: { id, deletedAt: null },
    include: {
      shades: { orderBy: { code: 'asc' } },
      variants: { orderBy: { sku: 'asc' } },
      images: {
        ...imageOrder,
        select: { id: true, shadeId: true, sortOrder: true, storageKey: true }
      },
      ingredients: { orderBy: { position: 'asc' }, select: { ingredient: { select: { name: true } } } }
    }
  });

const ingredientRows = (names: string[]) =>
  // Cùng một thành phần nhập hai lần chỉ giữ lần đầu
  [...new Set(names)].map((name, position) => ({
    position,
    ingredient: { connectOrCreate: { where: { name }, create: { name } } }
  }));

export const createProduct = ({ ingredients, shades, ...data }: ProductInput) =>
  prisma.product.create({
    data: { ...data, ingredients: { create: ingredientRows(ingredients) }, shades: { create: shades } },
    select: { id: true, shades: { select: { id: true, code: true } } }
  });

/** Danh sách thành phần được thay toàn bộ, trong cùng transaction với phần còn lại. */
export const updateProduct = (id: string, { ingredients, ...data }: Partial<Omit<ProductInput, 'shades'>>) =>
  prisma.product.update({
    where: { id, deletedAt: null },
    data: { ...data, ingredients: ingredients && { deleteMany: {}, create: ingredientRows(ingredients) } },
    select: { id: true }
  });

export const createShade = (productId: string, data: ShadeInput) =>
  prisma.productShade.create({ data: { ...data, productId }, select: { id: true } });

export const updateShade = (id: string, data: Partial<ShadeInput>) => prisma.productShade.update({ where: { id }, data });

export const createVariant = (productId: string, data: VariantInput) =>
  prisma.productVariant.create({ data: { ...data, productId }, select: { id: true } });

export const updateVariant = (id: string, data: Partial<VariantInput>) => prisma.productVariant.update({ where: { id }, data });

export const productHasShade = async (productId: string, id: string) =>
  (await prisma.productShade.count({ where: { id, productId } })) > 0;

/** Ảnh mới nằm cuối. */
export async function createImage(productId: string, storageKey: string, shadeId?: string) {
  const last = await prisma.productImage.aggregate({ where: { productId }, _max: { sortOrder: true } });
  const sortOrder = (last._max.sortOrder ?? -1) + 1;
  return prisma.productImage.create({ data: { productId, storageKey, shadeId, sortOrder }, select: { id: true } });
}

export const findImage = (id: string) => prisma.productImage.findUnique({ where: { id }, select: { productId: true, storageKey: true } });
export const updateImage = (id: string, data: ImageInput | { storageKey: string }) => prisma.productImage.update({ where: { id }, data });
export const deleteImage = (id: string) => prisma.productImage.deleteMany({ where: { id } });

// ---------- Danh mục và thương hiệu ----------

const withCount = { id: true, name: true, slug: true, _count: { select: { products: true } } } as const;

export const findCategories = () =>
  prisma.category.findMany({ orderBy: { name: 'asc' }, select: { ...withCount, parentId: true, imageStorageKey: true } });

export const findCategory = (id: string) =>
  prisma.category.findUnique({
    where: { id },
    select: { parentId: true, imageStorageKey: true, _count: { select: { children: true, products: true } } }
  });

export const createCategory = (data: CategoryInput) => prisma.category.create({ data, select: { id: true } });
export const updateCategory = (id: string, data: Partial<CategoryInput>) => prisma.category.update({ where: { id }, data });
export const setCategoryImage = (id: string, imageStorageKey: string | null) =>
  prisma.category.update({ where: { id }, data: { imageStorageKey } });
export const deleteCategory = (id: string) => prisma.category.delete({ where: { id } });

export const findBrands = () => prisma.brand.findMany({ orderBy: { name: 'asc' }, select: withCount });
export const createBrand = (data: BrandInput) => prisma.brand.create({ data, select: { id: true } });
export const updateBrand = (id: string, data: Partial<BrandInput>) => prisma.brand.update({ where: { id }, data });
export const deleteBrand = (id: string) => prisma.brand.delete({ where: { id } });
