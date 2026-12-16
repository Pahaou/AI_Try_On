import { Search } from 'lucide-react';
import type { UrlFilters } from '../hooks/useUrlFilters';

type Props = { filters: UrlFilters; placeholder: string; className?: string };

export function SearchBox({ filters, placeholder, className }: Props) {
  const value = filters.query.get('q') ?? '';
  return (
    <form
      role="search"
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        filters.setFilter('q', String(new FormData(event.currentTarget).get('q')).trim());
      }}
    >
      <label htmlFor="q" className="mb-1 block text-sm">Tìm kiếm</label>
      <div className="relative">
        {/* key: ô nhập theo kịp URL khi bấm quay lại hoặc xóa bộ lọc */}
        <input key={value} id="q" name="q" type="search" maxLength={100} defaultValue={value} placeholder={placeholder} className="field pr-12" />
        <button type="submit" aria-label="Tìm" className="absolute inset-y-0 right-0 flex w-11 items-center justify-center">
          <Search size={18} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
}
