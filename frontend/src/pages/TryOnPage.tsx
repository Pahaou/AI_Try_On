import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Studio } from '../features/tryon/Studio';
import { fetchLipsticks } from '../services/tryon';
import type { Product } from '../types/catalog';

export function TryOnPage() {
  const [products, setProducts] = useState<Product[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [params, setParams] = useSearchParams();

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    fetchLipsticks(controller.signal)
      .then(setProducts)
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => controller.abort();
  }, [attempt]);

  const shadeId = params.get('shade');
  const product = products?.find(({ shades }) => shades.some(({ id }) => id === shadeId)) ?? products?.[0];
  const shade = product?.shades.find(({ id }) => id === shadeId) ?? product?.shades[0];

  return (
    <>
      <header className="header">
        <Link className="brand" to="/">MAI BEAUTY</Link>
        <Link className="flex min-h-11 items-center text-sm underline underline-offset-4" to="/">Về trang chủ</Link>
      </header>
      <main className="px-[5%] pb-16 pt-8 min-[701px]:px-[7%]">
        <h1 className="mb-6 text-balance font-display text-3xl lg:text-4xl">Thử son trên ảnh của bạn</h1>
        {failed ? (
          <div role="alert" className="bg-beige p-8 text-center">
            <p className="mb-4">Chưa tải được danh sách son. Kiểm tra kết nối rồi thử lại.</p>
            <button type="button" className="button primary" onClick={() => setAttempt(attempt + 1)}>Thử lại</button>
          </div>
        ) : !products ? (
          <div
            role="status"
            aria-label="Đang tải danh sách son"
            className="h-[34rem] animate-pulse bg-beige motion-reduce:animate-none"
          />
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
      </main>
    </>
  );
}
