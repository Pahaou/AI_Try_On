import { useSearchParams } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { Studio } from '../features/tryon/Studio';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { ProductList } from '../types/catalog';
import { canTryOn } from '../utils/tryon';

// shortcut: chỉ nạp 48 sản phẩm mới nhất (giới hạn một trang của API), nạp riêng từng loại khi catalog vượt số này
const PRODUCTS = '/products?tryOn=true&limit=48';

export function TryOnPage() {
  usePageTitle('Thử màu ảo');
  const { data, error, retry } = useApi<ProductList>(PRODUCTS);
  const [params, setParams] = useSearchParams();

  const products = data?.items.filter(canTryOn);
  const shadeId = params.get('shade');
  const product = products?.find(({ shades }) => shades.some(({ id }) => id === shadeId)) ?? products?.find(({ tryOnType }) => tryOnType === 'LIPSTICK') ?? products?.[0];
  const shade = product?.shades.find(({ id }) => id === shadeId) ?? product?.shades[0];

  return (
    <div className="container-page pt-8">
      <h1 className="mb-6 text-balance font-display text-3xl lg:text-4xl">Thử màu trên ảnh của bạn</h1>
      {error ? (
        <LoadError message="Chưa tải được danh sách sản phẩm. Kiểm tra kết nối rồi thử lại." onRetry={retry} />
      ) : !products ? (
        <div role="status" aria-label="Đang tải danh sách sản phẩm" className="skeleton h-[34rem]" />
      ) : product && shade ? (
        <Studio
          products={products}
          product={product}
          shade={shade}
          onSelect={({ id }) => setParams({ shade: id }, { replace: true })}
        />
      ) : (
        <p className="bg-beige p-8 text-center">Hiện chưa có sản phẩm nào hỗ trợ thử ảo.</p>
      )}
    </div>
  );
}
