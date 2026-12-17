import { ProductStatus, ShadeFinish, TryOnType } from '@prisma/client';
import { z } from 'zod';
import { forUpdate, pageSchema, searchSchema, slugSchema, textSchema } from '../../../validators.js';

// Nhận dạng chuỗi để không mất chính xác khi qua số thực
const price = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);

export const productListSchema = pageSchema.extend({
  q: searchSchema,
  status: z.enum(ProductStatus).optional()
});

const product = z.strictObject({
  name: textSchema(180).min(1),
  slug: slugSchema(200),
  categoryId: z.uuid(),
  brandId: z.uuid(),
  description: textSchema(5000),
  usageInstructions: textSchema(5000).nullable(),
  price,
  tryOnType: z.enum(TryOnType).nullable(),
  isFeatured: z.boolean(),
  status: z.enum(ProductStatus),
  /** Theo thứ tự in trên bao bì */
  ingredients: z.array(textSchema(160).min(1)).max(100)
});
export const updateProductSchema = forUpdate(product);

const shade = z.strictObject({
  code: textSchema(40).min(1),
  name: textSchema(100).min(1),
  hexColor: z.string().regex(/^#[0-9a-f]{6}$/i).toUpperCase(),
  finish: z.enum(ShadeFinish),
  coverage: z.number().min(0).max(1),
  isActive: z.boolean()
});
/** Sản phẩm mới được tạo cùng các màu của nó trong một lần. */
export const createProductSchema = product.extend({ shades: z.array(shade).max(50).default([]) });
export const createShadeSchema = shade;
export const updateShadeSchema = forUpdate(shade);

const variant = z.strictObject({
  shadeId: z.uuid().nullable(),
  sku: textSchema(60).min(1),
  sizeLabel: textSchema(40).min(1).nullable(),
  /** null = dùng giá của sản phẩm */
  price: price.nullable(),
  stock: z.int().min(0).max(1_000_000),
  isActive: z.boolean()
});
export const createVariantSchema = variant;
export const updateVariantSchema = forUpdate(variant);

export const createImageSchema = z.strictObject({ shadeId: z.uuid().optional() });
export const updateImageSchema = forUpdate(
  z.strictObject({
    /** null = ảnh chung của mọi màu */
    shadeId: z.uuid().nullable(),
    /** Số nhỏ hiện trước; ảnh đầu tiên là ảnh đại diện */
    sortOrder: z.int().min(0).max(1000)
  })
);

const brand = z.strictObject({ name: textSchema(120).min(1), slug: slugSchema(140) });
export const createBrandSchema = brand;
export const updateBrandSchema = forUpdate(brand);

const category = brand.extend({ parentId: z.uuid().nullable() });
export const createCategorySchema = category;
export const updateCategorySchema = forUpdate(category);

export type ProductList = z.infer<typeof productListSchema>;
export type ProductInput = z.infer<typeof createProductSchema>;
export type ShadeInput = z.infer<typeof createShadeSchema>;
export type VariantInput = z.infer<typeof createVariantSchema>;
export type ImageInput = z.infer<typeof updateImageSchema>;
export type BrandInput = z.infer<typeof createBrandSchema>;
export type CategoryInput = z.infer<typeof createCategorySchema>;
