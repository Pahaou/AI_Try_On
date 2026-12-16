import { useSearchParams } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { Studio } from '../features/tryon/Studio';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { ProductList } from '../types/catalog';

// shortcut: chỉ nạp 48 sản phẩm đầu (giới hạn một trang của API), thêm ô tìm kiếm khi catalog son vượt số này
const LIPSTICKS = '/products?tryOnType=LIPSTICK&limit=48';

export function TryOnPage() {
  usePageTitle('Thử son ảo');
  const { data, error, retry } = useApi<ProductList>(LIPSTICKS);
  const [params, setParams] = useSearchParams();

  const products = data?.items.filter(({ shades }) => shades.length > 0);
  const shadeId = params.get('shade');
  const product = products?.find(({ shades }) => shades.some(({ id }) => id === shadeId)) ?? products?.[0];
  const shade = product?.shades.find(({ id }) => id === shadeId) ?? product?.shades[0];

  return (
    <div className="container-page pt-8">
      <h1 className="mb-6 text-balance font-display text-3xl lg:text-4xl">Thử son trên ảnh của bạn</h1>
      {error ? (
        <LoadError message="Chưa tải được danh sách son. Kiểm tra kết nối rồi thử lại." onRetry={retry} />
      ) : !products ? (
        <div role="status" aria-label="Đang tải danh sách son" className="skeleton h-[34rem]" />
      ) : product && shade ? (
        <Studio
          products={products}
          product={product}
          shade={shade}
          onSelect={({ id }) => setParams({ shade: id }, { replace: true })}
        />
      ) : (
        <p className="bg-beige p-8 text-center">Hiện chưa có màu son nào hỗ trợ thử ảo.</p>
      )}
    </div>
  );
}
