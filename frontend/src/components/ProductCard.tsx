import { Link } from 'react-router-dom';
import type { Product } from '../types/catalog';
import { formatPrice } from '../utils/format';
import { canTryOn, tryOnPath } from '../utils/tryon';
import { FavoriteButton } from './FavoriteButton';

export function ProductCard({ product }: { product: Product }) {
  const { name, slug, brand, price, shades, images } = product;
  return (
    <article className="relative flex flex-col">
      <div className="mb-4 aspect-[4/5] overflow-hidden bg-nude">
        {images[0] ? (
          <img src={images[0].url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          // Chưa có ảnh thì dùng chính bảng màu thật của sản phẩm
          <div aria-hidden="true" className="flex h-full">
            {shades.map(({ id, hexColor }) => <span key={id} className="flex-1" style={{ backgroundColor: hexColor }} />)}
          </div>
        )}
      </div>
      <p className="text-sm text-muted">{brand.name}</p>
      <h3 className="mt-1 font-medium">
        {/* Phủ liên kết lên cả thẻ, trừ nút yêu thích và nút thử */}
        <Link to={`/products/${slug}`} className="underline-offset-4 after:absolute after:inset-0 hover:underline">{name}</Link>
      </h3>
      <p className="mt-1 text-sm">{formatPrice(price)}</p>
      {images[0] && shades.length > 0 && (
        <div aria-hidden="true" className="mt-3 flex flex-wrap gap-1.5">
          {shades.map(({ id, hexColor }) => (
            <span key={id} className="h-4 w-4 rounded-full" style={{ backgroundColor: hexColor }} />
          ))}
        </div>
      )}
      <FavoriteButton product={product} className="absolute right-2 top-2" />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-3 text-sm">
        <span className="flex min-h-11 items-center text-muted">{shades.length} màu</span>
        {canTryOn(product) && (
          <Link to={tryOnPath(shades[0].id)} className="text-link relative" aria-label={`Thử ảo ${name}`}>Thử ảo</Link>
        )}
      </div>
    </article>
  );
}
