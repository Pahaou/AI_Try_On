import { randomUUID } from 'node:crypto';
import { HttpError } from '../../../middleware/error.js';
import { destroyImage, publicImageUrl, replaceImage, uploadImage, withImageUrl } from '../../../services/cloudinary.js';
import * as repository from './repository.js';
import type { CategoryInput, ImageInput, ProductList } from './validators.js';

export async function listProducts(query: ProductList) {
  const [rows, total] = await repository.findProducts(query);
  const items = rows.map(({ _count, images, ...product }) => ({
    ...product,
    imageUrl: images[0] ? publicImageUrl(images[0].storageKey) : null,
    shadeCount: _count.shades,
    variantCount: _count.variants
  }));
  return { items, page: query.page, limit: query.limit, total };
}

export async function getProduct(id: string) {
  const product = await repository.findProduct(id);
  if (!product) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  return {
    ...product,
    shades: product.shades.map((shade) => ({ ...shade, coverage: shade.coverage.toNumber() })),
    images: product.images.map(({ storageKey, ...image }) => ({ ...image, url: publicImageUrl(storageKey) })),
    ingredients: product.ingredients.map(({ ingredient }) => ingredient.name)
  };
}

async function checkShade(productId: string, shadeId?: string | null) {
  if (shadeId && !(await repository.productHasShade(productId, shadeId))) {
    throw new HttpError(409, 'CONFLICT', 'Màu này không thuộc sản phẩm');
  }
}

export async function createImage(productId: string, image: Buffer, shadeId?: string) {
  if (!(await repository.findProduct(productId))) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  await checkShade(productId, shadeId);
  const key = `products/${randomUUID()}`;
  await uploadImage(image, key, 'upload');
  return repository.createImage(productId, key, shadeId);
}

async function requireImage(id: string) {
  const image = await repository.findImage(id);
  if (!image) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy ảnh');
  return image;
}

export async function updateImage(id: string, input: ImageInput) {
  await checkShade((await requireImage(id)).productId, input.shadeId);
  await repository.updateImage(id, input);
}

/** Đổi ảnh, giữ nguyên màu và thứ tự. */
export async function setImageFile(id: string, image: Buffer) {
  const { storageKey } = await requireImage(id);
  await replaceImage('products', image, storageKey, (key) => repository.updateImage(id, { storageKey: key }));
}

/** Xóa ảnh trước, xóa dòng sau: lỗi giữa chừng thì vẫn còn dòng để bấm xóa lại. */
export async function deleteImage(id: string) {
  await destroyImage((await requireImage(id)).storageKey, 'upload');
  await repository.deleteImage(id);
}

const withProductCount = <T extends { _count: { products: number } }>({ _count, ...row }: T) => ({
  ...row,
  productCount: _count.products
});

export const listCategories = async () => (await repository.findCategories()).map((row) => withImageUrl(withProductCount(row)));
export const listBrands = async () => (await repository.findBrands()).map(withProductCount);

/** Danh mục chỉ có hai cấp, vì lọc sản phẩm theo danh mục cha chỉ tính các con trực tiếp. */
async function checkParent(parentId: string | null | undefined, id?: string) {
  if (!parentId) return;
  const parent = await repository.findCategory(parentId);
  const self = id ? await repository.findCategory(id) : null;
  if (!parent || parent.parentId || parentId === id || (self && self._count.children > 0)) {
    throw new HttpError(409, 'CONFLICT', 'Danh mục chỉ có hai cấp: hãy chọn danh mục cha ở cấp trên cùng');
  }
}

export async function createCategory(input: CategoryInput) {
  await checkParent(input.parentId);
  return repository.createCategory(input);
}

export async function updateCategory(id: string, input: Partial<CategoryInput>) {
  await checkParent(input.parentId, id);
  await repository.updateCategory(id, input);
}

async function requireCategory(id: string) {
  const category = await repository.findCategory(id);
  if (!category) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy danh mục');
  return category;
}

export async function setCategoryImage(id: string, image: Buffer) {
  const { imageStorageKey } = await requireCategory(id);
  await replaceImage('categories', image, imageStorageKey, (key) => repository.setCategoryImage(id, key));
}

export async function removeCategoryImage(id: string) {
  const { imageStorageKey } = await requireCategory(id);
  if (!imageStorageKey) return;
  await destroyImage(imageStorageKey, 'upload');
  await repository.setCategoryImage(id, null);
}

/** Còn sản phẩm thì khóa ngoại RESTRICT từ chối và middleware lỗi trả 409, nên khi đó không được gỡ ảnh trước. */
export async function deleteCategory(id: string) {
  if ((await requireCategory(id))._count.products === 0) await removeCategoryImage(id);
  await repository.deleteCategory(id);
}
