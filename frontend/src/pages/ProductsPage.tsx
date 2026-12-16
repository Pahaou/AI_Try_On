import { Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { useCategories } from '../components/Layout';
import { LoadError } from '../components/LoadError';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductGrid';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { Named, ProductList } from '../types/catalog';

/** Bộ lọc nằm trên URL và trùng tên tham số của API, nên chuyển thẳng sang API. */
const FILTERS = ['q', 'categoryId', 'brandId', 'tryOnType', 'sort', 'page'];

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const categories = useCategories();
  const { data: brands } = useApi<Named[]>('/brands');
  const query = new URLSearchParams([...params].filter(([key, value]) => FILTERS.includes(key) && value));
  const { data, error, loading, retry } = useApi<ProductList>(`/products?${query}`);

  const category = categories?.find(({ id }) => id === params.get('categoryId'));
  const title = category?.name ?? 'Tất cả sản phẩm';
  usePageTitle(title);

  const withParam = (key: string, value: string) => {
    const next = new URLSearchParams(query);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    return next;
  };
  const filter = (key: string, value: string) => setParams(withParam(key, value));
  const pages = data ? Math.ceil(data.total / data.limit) : 0;

  return (
    <div className="container-page pt-8 lg:pt-12">
      <h1 className="font-display text-3xl lg:text-4xl">{title}</h1>

      <div className="mt-6 grid grid-cols-2 items-end gap-4 lg:grid-cols-[2fr_1fr_1fr_1fr_auto]">
        <form
          role="search"
          className="col-span-2 lg:col-span-1"
          onSubmit={(event) => {
            event.preventDefault();
            filter('q', String(new FormData(event.currentTarget).get('q')).trim());
          }}
        >
          <label htmlFor="q" className="mb-1 block text-sm">Tìm kiếm</label>
          <div className="relative">
            {/* key: ô nhập theo kịp URL khi bấm quay lại hoặc xóa bộ lọc */}
            <input
              key={params.get('q')}
              id="q"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={params.get('q') ?? ''}
              placeholder="Tên sản phẩm, thương hiệu"
              className="field pr-12"
            />
            <button type="submit" aria-label="Tìm" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center">
              <Search size={18} aria-hidden="true" />
            </button>
          </div>
        </form>
        <Select label="Danh mục" value={params.get('categoryId')} onChange={(value) => filter('categoryId', value)}>
          <option value="">Tất cả</option>
          {categories?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <Select label="Thương hiệu" value={params.get('brandId')} onChange={(value) => filter('brandId', value)}>
          <option value="">Tất cả</option>
          {brands?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </Select>
        <Select label="Sắp xếp" value={params.get('sort')} onChange={(value) => filter('sort', value)}>
          <option value="">Mới nhất</option>
          <option value="price_asc">Giá thấp đến cao</option>
          <option value="price_desc">Giá cao đến thấp</option>
        </Select>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-5 w-5 accent-rose"
            checked={params.get('tryOnType') === 'LIPSTICK'}
            onChange={(event) => filter('tryOnType', event.target.checked ? 'LIPSTICK' : '')}
          />
          Có thể thử ảo
        </label>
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

      {data && pages > 1 && data.page <= pages && (
        <nav aria-label="Phân trang" className="mt-12 flex items-center justify-center gap-6">
          {data.page > 1 && <Link className="button secondary" to={`?${withParam('page', String(data.page - 1))}`}>Trang trước</Link>}
          <span className="text-sm">Trang {data.page} / {pages}</span>
          {data.page < pages && <Link className="button secondary" to={`?${withParam('page', String(data.page + 1))}`}>Trang sau</Link>}
        </nav>
      )}
    </div>
  );
}

const ClearFilters = () => (
  <p className="text-center"><Link to="/products" className="text-link">Xóa bộ lọc</Link></p>
);

type SelectProps = { label: string; value: string | null; onChange: (value: string) => void; children: React.ReactNode };

function Select({ label, value, onChange, children }: SelectProps) {
  return (
    <label className="min-w-0 text-sm">
      <span className="mb-1 block">{label}</span>
      <select className="field" value={value ?? ''} onChange={(event) => onChange(event.target.value)}>{children}</select>
    </label>
  );
}
