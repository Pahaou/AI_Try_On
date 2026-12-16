import { Link } from 'react-router-dom';
import { CheckField, SelectField } from '../components/Field';
import { useCategories } from '../components/Layout';
import { LoadError } from '../components/LoadError';
import { Pagination } from '../components/Pagination';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductGrid';
import { SearchBox } from '../components/SearchBox';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUrlFilters } from '../hooks/useUrlFilters';
import type { Named, ProductList } from '../types/catalog';

const FILTERS = ['q', 'categoryId', 'brandId', 'tryOnType', 'sort', 'page'];

export function ProductsPage() {
  const filters = useUrlFilters(FILTERS);
  const { query, setFilter: filter } = filters;
  const categories = useCategories();
  const { data: brands } = useApi<Named[]>('/brands');
  const { data, error, loading, retry } = useApi<ProductList>(`/products?${query}`);

  const category = categories?.find(({ id }) => id === query.get('categoryId'));
  const title = category?.name ?? 'Tất cả sản phẩm';
  usePageTitle(title);

  return (
    <div className="container-page pt-8 lg:pt-12">
      <h1 className="font-display text-3xl lg:text-4xl">{title}</h1>

      <div className="mt-6 grid grid-cols-2 items-end gap-4 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <SearchBox filters={filters} placeholder="Tên sản phẩm, thương hiệu" className="col-span-2 lg:col-span-1" />
        <SelectField label="Danh mục" value={query.get('categoryId') ?? ''} onChange={(event) => filter('categoryId', event.target.value)}>
          <option value="">Tất cả</option>
          {categories?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <SelectField label="Thương hiệu" value={query.get('brandId') ?? ''} onChange={(event) => filter('brandId', event.target.value)}>
          <option value="">Tất cả</option>
          {brands?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <SelectField label="Sắp xếp" value={query.get('sort') ?? ''} onChange={(event) => filter('sort', event.target.value)}>
          <option value="">Mới nhất</option>
          <option value="price_asc">Giá thấp đến cao</option>
          <option value="price_desc">Giá cao đến thấp</option>
        </SelectField>
        <CheckField
          label="Có thể thử ảo"
          checked={query.get('tryOnType') === 'LIPSTICK'}
          onChange={(event) => filter('tryOnType', event.target.checked ? 'LIPSTICK' : '')}
        />
      </div>

      <p role="status" className="my-6 min-h-5 text-sm text-muted">
        {loading ? 'Đang tải sản phẩm' : data && `${data.total} sản phẩm`}
      </p>

      {error && !loading ? (
        <>
          <LoadError message="Chưa tải được sản phẩm. Kiểm tra kết nối rồi thử lại, hoặc xóa bộ lọc." onRetry={retry} />
          <ClearFilters />
        </>
      ) : !data ? (
        // Dòng trạng thái ở trên đã báo đang tải
        <div aria-hidden="true"><ProductGridSkeleton count={8} /></div>
      ) : data.items.length === 0 ? (
        <div className="bg-beige p-8 text-center">
          <p>Không có sản phẩm nào khớp với lựa chọn này.</p>
          <ClearFilters />
        </div>
      ) : (
        <div className={`transition-opacity ${loading ? 'opacity-50' : ''}`}>
          <ProductGrid products={data.items} />
        </div>
      )}

      {data && <Pagination {...data} withParam={filters.withParam} />}
    </div>
  );
}

const ClearFilters = () => (
  <p className="text-center"><Link to="/products" className="text-link">Xóa bộ lọc</Link></p>
);
