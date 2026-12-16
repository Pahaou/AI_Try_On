import type { ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FavoriteButton } from '../components/FavoriteButton';
import { LoadError } from '../components/LoadError';
import { ShadePicker } from '../components/ShadePicker';
import { ReviewSection } from '../features/reviews/ReviewSection';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { ProductDetail, Shade } from '../types/catalog';
import { formatPrice } from '../utils/format';
import { canTryOn, tryOnPath } from '../utils/tryon';
import { NotFoundPage } from './NotFoundPage';

export function ProductPage() {
  const { slug } = useParams();
  const { data: product, error, loading, retry } = useApi<ProductDetail>(`/products/${encodeURIComponent(slug!)}`);
  usePageTitle(product?.name);

  if (loading) {
    return (
      <div role="status" aria-label="Đang tải sản phẩm" className="container-page grid gap-10 pt-8 lg:grid-cols-2 lg:pt-12">
        <div className="skeleton aspect-square" />
        <div className="skeleton h-96" />
      </div>
    );
  }
  if (error === 'NOT_FOUND') return <NotFoundPage title="Không tìm thấy sản phẩm" />;
  if (!product) {
    return (
      <div className="container-page pt-12">
        <LoadError message="Chưa tải được sản phẩm. Kiểm tra kết nối rồi thử lại." onRetry={retry} />
      </div>
    );
  }
  return <Detail product={product} />;
}

function Detail({ product }: { product: ProductDetail }) {
  const [params, setParams] = useSearchParams();
  const shade = product.shades.find(({ id }) => id === params.get('shade')) ?? product.shades[0];
  const variants = product.variants.filter(({ shadeId }) => !shadeId || shadeId === shade?.id);

  return (
    <div className="container-page pt-6 lg:pt-10">
      <nav aria-label="Đường dẫn" className="mb-4 flex gap-2 text-sm">
        <Link to="/products" className="text-link font-normal">Sản phẩm</Link>
        <span aria-hidden="true" className="flex items-center">/</span>
        <Link to={`/products?categoryId=${product.category.id}`} className="text-link font-normal">{product.category.name}</Link>
      </nav>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <Gallery product={product} shade={shade} />
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-muted">{product.brand.name}</p>
              <h1 className="mt-1 text-balance font-display text-3xl lg:text-4xl">{product.name}</h1>
              <p className="mt-3 text-lg">{formatPrice(product.price)}</p>
            </div>
            <FavoriteButton product={product} className="shrink-0" />
          </div>
          <p className="max-w-prose leading-relaxed">{product.description}</p>
          {shade && (
            <ShadePicker
              shades={product.shades}
              selected={shade}
              onSelect={({ id }) => setParams({ shade: id }, { replace: true, preventScrollReset: true })}
            />
          )}
          {shade && canTryOn(product) && (
            <Link to={tryOnPath(shade.id)} className="button primary self-start">Thử màu {shade.name}</Link>
          )}
          {variants.length > 0 && <Variants variants={variants} />}
          {product.usageInstructions && <Section title="Cách dùng">{product.usageInstructions}</Section>}
          {product.ingredients.length > 0 && (
            <Section title="Thành phần">{product.ingredients.map(({ name }) => name).join(', ')}.</Section>
          )}
        </div>
      </div>
      <ReviewSection productId={product.id} />
    </div>
  );
}

function Gallery({ product, shade }: { product: ProductDetail; shade?: Shade }) {
  const images = product.images.filter(({ shadeId }) => !shadeId || shadeId === shade?.id);
  if (images.length === 0) {
    return (
      <div
        role="img"
        aria-label={shade ? `Màu ${shade.name}` : 'Chưa có ảnh sản phẩm'}
        className="aspect-[4/3] bg-nude lg:aspect-square"
        style={{ backgroundColor: shade?.hexColor }}
      />
    );
  }
  return (
    <ul aria-label="Ảnh sản phẩm" tabIndex={0} className="flex snap-x snap-mandatory gap-4 self-start overflow-x-auto">
      {images.map(({ id, url }, index) => (
        <li key={id} className="w-full shrink-0 snap-start">
          <img src={url} alt={`${product.name}, ảnh ${index + 1} / ${images.length}`} className="aspect-square w-full bg-nude object-cover" />
        </li>
      ))}
    </ul>
  );
}

function Variants({ variants }: { variants: ProductDetail['variants'] }) {
  return (
    <table className="w-full text-left text-sm">
      <caption className="mb-2 text-left font-semibold">Phiên bản</caption>
      <thead>
        <tr className="border-b border-line text-muted">
          {['Dung tích', 'Mã SKU', 'Giá', 'Tình trạng'].map((label) => (
            <th key={label} scope="col" className="py-2 pr-3 font-normal">{label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {variants.map(({ id, sizeLabel, sku, price, inStock }) => (
          <tr key={id} className="border-b border-line">
            <td className="py-3 pr-3">{sizeLabel ?? 'Một cỡ'}</td>
            <td className="break-all py-3 pr-3">{sku}</td>
            <td className="whitespace-nowrap py-3 pr-3">{formatPrice(price)}</td>
            <td className="py-3">{inStock ? 'Còn hàng' : 'Hết hàng'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="max-w-prose">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-2 leading-relaxed">{children}</p>
    </section>
  );
}
