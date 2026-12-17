import { Link } from 'react-router-dom';
import { SelectField } from '../../components/Field';
import { Pagination } from '../../components/Pagination';
import { SearchBox } from '../../components/SearchBox';
import { PRODUCT_STATUS, toOptions } from '../../features/admin/labels';
import { Loaded } from '../../features/admin/Loaded';
import { Thumbnail } from '../../features/admin/Thumbnail';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import type { Page, ProductRow } from '../../types/admin';
import { formatPrice } from '../../utils/format';

export function ProductListPage() {
  usePageTitle('Quản lý sản phẩm');
  const filters = useUrlFilters(['q', 'status', 'page']);
  const api = useApi<Page<ProductRow>>(`/admin/products?${filters.query}`);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl">Sản phẩm</h1>
        <Link to="/admin/products/new" className="button primary">Thêm sản phẩm</Link>
      </div>
      <div className="my-6 grid max-w-3xl gap-4 sm:grid-cols-[2fr_1fr]">
        <SearchBox filters={filters} placeholder="Tên, thương hiệu, danh mục" />
        <SelectField label="Trạng thái" value={filters.query.get('status') ?? ''} onChange={({ target }) => filters.setFilter('status', target.value)}>
          <option value="">Tất cả</option>
          {toOptions(PRODUCT_STATUS)}
        </SelectField>
      </div>
      <Loaded api={api}>
        {(data) => (
          <>
            <p role="status" className="mb-2 text-sm text-muted">{data.total} sản phẩm</p>
            <ul className="divide-y divide-line border-y border-line empty:hidden">
              {data.items.map(({ id, name, imageUrl, brand, category, price, status, isFeatured, shadeCount, variantCount }) => (
                <li key={id} className="grid gap-x-6 py-3 md:grid-cols-[2fr_1fr_1fr] md:items-center">
                  <div className="flex min-w-0 items-center gap-4">
                    <Thumbnail url={imageUrl} />
                    <div className="min-w-0">
                      <Link to={`/admin/products/${id}`} className="text-link break-words text-base">{name}</Link>
                      <p className="text-sm text-muted">{brand.name}, {category.name}{!imageUrl && ', chưa có ảnh'}</p>
                    </div>
                  </div>
                  <p className="text-sm">{formatPrice(price)}, {shadeCount} màu, {variantCount} SKU</p>
                  <p className="text-sm">{PRODUCT_STATUS[status]}{isFeatured && ', nổi bật'}</p>
                </li>
              ))}
            </ul>
            {data.items.length === 0 && <p className="py-6">Không có sản phẩm nào khớp.</p>}
            <Pagination {...data} withParam={filters.withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
