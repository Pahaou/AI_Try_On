import { env } from '../../config/env.js';
import { HttpError } from '../../middleware/error.js';
import type { RecordKey } from '../../validators.js';
import * as repository from './repository.js';
import type { ProductQuery } from './validators.js';

const imageUrl = (storageKey: string) =>
  `https://res.cloudinary.com/${env.CLOUDINARY_CLOUD_NAME}/image/upload/f_auto,q_auto/${storageKey}`;

export const toPublicProduct = <T extends repository.ProductRow>(product: T) => ({
  ...product,
  shades: product.shades.map((shade) => ({ ...shade, coverage: shade.coverage.toNumber() })),
  images: product.images.map(({ storageKey, ...image }) => ({ ...image, url: imageUrl(storageKey) }))
});

export const listCategories = repository.findCategories;
export const listBrands = repository.findBrands;

export async function listProducts(query: ProductQuery) {
  const [items, total] = await repository.findProducts(query);
  return { items: items.map(toPublicProduct), page: query.page, limit: query.limit, total };
}

/** Sản phẩm đang bán, hoặc lỗi 404. */
export async function requireProduct(key: RecordKey) {
  const product = await repository.findProduct(key);
  if (!product) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  return product;
}

export async function getProduct(key: RecordKey) {
  const product = await requireProduct(key);
  return {
    ...toPublicProduct(product),
    ingredients: product.ingredients.map(({ ingredient }) => ingredient),
    // Không công khai số lượng tồn kho chính xác
    variants: product.variants.map(({ stock, price, ...variant }) => ({
      ...variant,
      price: price ?? product.price,
      inStock: stock > 0
    }))
  };
}
