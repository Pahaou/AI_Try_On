import { HttpError } from '../../../middleware/error.js';
import * as repository from './repository.js';
import type { CategoryInput, ProductList } from './validators.js';

export async function listProducts(query: ProductList) {
  const [rows, total] = await repository.findProducts(query);
  const items = rows.map(({ _count, ...product }) => ({ ...product, shadeCount: _count.shades, variantCount: _count.variants }));
  return { items, page: query.page, limit: query.limit, total };
}

export async function getProduct(id: string) {
  const product = await repository.findProduct(id);
  if (!product) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  return {
    ...product,
    shades: product.shades.map((shade) => ({ ...shade, coverage: shade.coverage.toNumber() })),
    ingredients: product.ingredients.map(({ ingredient }) => ingredient.name)
  };
}

const withProductCount = <T extends { _count: { products: number } }>({ _count, ...row }: T) => ({
  ...row,
  productCount: _count.products
});

export const listCategories = async () => (await repository.findCategories()).map(withProductCount);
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
