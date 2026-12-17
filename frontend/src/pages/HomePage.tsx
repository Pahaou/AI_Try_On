import { Link } from 'react-router-dom';
import { useCategories } from '../components/Layout';
import { LoadError } from '../components/LoadError';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductGrid';
import { TipGrid } from '../components/TipGrid';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { ProductList } from '../types/catalog';
import type { TipList } from '../types/tips';
import { tryOnPath } from '../utils/tryon';

const HERO_SHADES = 6;
const STEPS = [
  { title: 'Chọn màu', text: 'Mọi màu đều lấy từ sản phẩm đang có trong cửa hàng.' },
  { title: 'Đưa ảnh vào', text: 'Tải ảnh lên hoặc chụp bằng camera. Ảnh nằm yên trên thiết bị của bạn.' },
  { title: 'So sánh', text: 'Kéo thanh trượt để xem trước và sau, chỉnh độ đậm rồi tải ảnh về.' }
];

export function HomePage() {
  usePageTitle();
  const categories = useCategories();
  const hasImages = categories?.some(({ imageUrl }) => imageUrl);
  return (
    <>
      <Hero />
      <section aria-labelledby="steps" className="bg-beige">
        <div className="container-page grid gap-8 py-14 lg:grid-cols-[1fr_2fr] lg:gap-16">
          <h2 id="steps" className="font-display text-3xl">Thử trước, chọn sau</h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {STEPS.map(({ title, text }, index) => (
              <li key={title} className="border-t border-brown pt-4">
                <h3 className="font-semibold">{index + 1}. {title}</h3>
                <p className="mt-2 text-sm leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
      {categories && categories.length > 0 && (
        <section aria-labelledby="categories" className="container-page pt-16">
          <h2 id="categories" className="font-display text-3xl">Danh mục</h2>
          <ul className="mt-6 grid grid-cols-2 gap-6 lg:grid-cols-4">
            {categories.map(({ id, name, imageUrl }) => (
              <li key={id} className={hasImages ? undefined : 'border-t border-line'}>
                <Link to={`/products?categoryId=${id}`} className="block text-lg underline-offset-4 hover:underline">
                  {/* Một danh mục có ảnh thì các danh mục còn lại giữ ô trống, để tên vẫn thẳng hàng */}
                  {hasImages && (
                    <span className="block aspect-square bg-nude">
                      {imageUrl && <img src={imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                    </span>
                  )}
                  <span className="flex min-h-14 items-center">{name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ProductSection id="featured" title="Nổi bật" query="featured=true&limit=4" />
      <ProductSection id="newest" title="Mới nhất" query="limit=4" moreLink />
      <Tips />
    </>
  );
}

/** Ẩn khi chưa có bài nào. */
function Tips() {
  const { data } = useApi<TipList>('/posts?kind=ARTICLE&limit=3');
  if (!data?.items.length) return null;
  return (
    <section aria-labelledby="tips" className="container-page pt-16">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id="tips" className="font-display text-3xl">Beauty Tips</h2>
        <Link to="/tips" className="text-link">Xem tất cả</Link>
      </div>
      <TipGrid tips={data.items} />
    </section>
  );
}

function Hero() {
  const { data, loading } = useApi<ProductList>('/products?tryOn=true&limit=6');
  // Xoay vòng qua các sản phẩm để các màu hiện ra đa dạng
  const shades = Array.from({ length: HERO_SHADES }, (_, round) => data?.items.flatMap(({ shades }) => shades[round] ?? []) ?? [])
    .flat()
    .slice(0, HERO_SHADES);

  return (
    <section className="container-page grid gap-10 py-10 lg:grid-cols-2 lg:items-center lg:gap-16 lg:py-16">
      <div>
        <h1 className="text-balance font-display text-5xl leading-[1.15] lg:text-6xl lg:leading-[1.15]">Tìm sắc màu thật là bạn.</h1>
        <p className="mt-5 max-w-md leading-relaxed">
          Thử son, má hồng, phấn mắt và kem nền ngay trên ảnh của bạn, trước khi quyết định.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/try-on" className="button primary">Thử màu ảo</Link>
          <Link to="/products" className="button secondary">Xem sản phẩm</Link>
        </div>
      </div>
      {loading && <div className="skeleton h-80 lg:h-[28rem]" />}
      {shades.length > 0 && (
        <ul aria-label="Chọn một màu để thử" className="grid h-80 grid-cols-3 lg:h-[28rem] lg:grid-cols-6">
          {shades.map(({ id, name, hexColor }) => (
            <li key={id} className="flex">
              <Link
                to={tryOnPath(id)}
                aria-label={`Thử màu ${name}`}
                className="group flex flex-1 items-end focus-visible:z-[1]"
                style={{ backgroundColor: hexColor }}
              >
                <span className="flex min-h-14 flex-1 items-center bg-cream px-2 text-sm leading-tight underline-offset-4 group-hover:underline">
                  {name}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type ProductSectionProps = { id: string; title: string; query: string; moreLink?: boolean };

function ProductSection({ id, title, query, moreLink }: ProductSectionProps) {
  const { data, error, retry } = useApi<ProductList>(`/products?${query}`);
  if (data?.items.length === 0) return null;
  return (
    <section aria-labelledby={id} className="container-page pt-16">
      <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id={id} className="font-display text-3xl">{title}</h2>
        {moreLink && <Link to="/products" className="text-link">Xem tất cả</Link>}
      </div>
      {error ? (
        <LoadError message="Chưa tải được sản phẩm." onRetry={retry} />
      ) : data ? (
        <ProductGrid products={data.items} />
      ) : (
        <ProductGridSkeleton count={4} />
      )}
    </section>
  );
}
