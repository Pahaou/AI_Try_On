import { Link } from 'react-router-dom';
import type { Product } from '../../types/catalog';
import { formatPrice } from '../../utils/format';
import { canTryOn, tryOnPath } from '../../utils/tryon';

/** Một dòng sản phẩm trong khung tư vấn. */
export function SuggestedProduct({ product, onOpen }: { product: Product; onOpen: () => void }) {
  const { name, slug, brand, price, shades, images } = product;
  return (
    <li className="flex items-center gap-3 border-b border-line py-2">
      <div aria-hidden="true" className="flex h-14 w-11 shrink-0 bg-nude">
        {images[0] ? (
          <img src={images[0].url} alt="" className="h-full w-full object-cover" />
        ) : (
          shades.map(({ id, hexColor }) => <span key={id} className="flex-1" style={{ backgroundColor: hexColor }} />)
        )}
      </div>
      <div className="min-w-0 flex-1">
        <Link to={`/products/${slug}`} onClick={onOpen} className="break-words font-medium underline underline-offset-4">{name}</Link>
        <p className="text-muted">{brand.name}, {formatPrice(price)}</p>
      </div>
      {canTryOn(product) && (
        <Link to={tryOnPath(shades[0].id)} onClick={onOpen} className="text-link shrink-0" aria-label={`Thử ảo ${name}`}>Thử ảo</Link>
      )}
    </li>
  );
}
