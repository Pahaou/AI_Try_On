import type { Product } from '../types/catalog';
import { ProductCard } from './ProductCard';

const GRID = 'grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4';

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <ul className={GRID}>
      {products.map((product) => (
        <li key={product.id} className="grid"><ProductCard product={product} /></li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count }: { count: number }) {
  return (
    <div role="status" aria-label="Đang tải sản phẩm" className={GRID}>
      {Array.from({ length: count }, (_, index) => (
        <div key={index}>
          <div className="skeleton mb-4 aspect-[4/5]" />
          <div className="skeleton h-24" />
        </div>
      ))}
    </div>
  );
}
