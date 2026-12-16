import { Link } from 'react-router-dom';
import type { UrlFilters } from '../hooks/useUrlFilters';

type Props = { page: number; limit: number; total: number; withParam: UrlFilters['withParam'] };

export function Pagination({ page, limit, total, withParam }: Props) {
  const pages = Math.ceil(total / limit);
  if (pages === 0 || (pages === 1 && page === 1)) return null;
  // Mục cuối của trang cuối vừa mất đi thì vẫn quay lại được
  const previous = Math.min(page - 1, pages);
  return (
    <nav aria-label="Phân trang" className="mt-12 flex items-center justify-center gap-6">
      {previous > 0 && <Link className="button secondary" to={`?${withParam('page', String(previous))}`}>Trang trước</Link>}
      {page <= pages && <span className="text-sm">Trang {page} / {pages}</span>}
      {page < pages && <Link className="button secondary" to={`?${withParam('page', String(page + 1))}`}>Trang sau</Link>}
    </nav>
  );
}
