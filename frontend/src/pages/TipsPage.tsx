import { LoadError } from '../components/LoadError';
import { Pagination } from '../components/Pagination';
import { TipGrid } from '../components/TipGrid';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUrlFilters } from '../hooks/useUrlFilters';
import type { TipList } from '../types/tips';

export function TipsPage() {
  usePageTitle('Beauty Tips');
  const { query, withParam } = useUrlFilters(['page']);
  const { data, error, retry } = useApi<TipList>(`/posts?kind=ARTICLE&${query}`);
  return (
    <div className="container-page pt-8 lg:pt-12">
      <h1 className="mb-8 font-display text-3xl lg:text-4xl">Beauty Tips</h1>
      {error ? (
        <LoadError message="Chưa tải được bài viết." onRetry={retry} />
      ) : !data ? (
        <div role="status" aria-label="Đang tải bài viết" className="skeleton h-64" />
      ) : data.items.length > 0 ? (
        <TipGrid tips={data.items} heading="h2" />
      ) : (
        <p>Chưa có bài viết nào.</p>
      )}
      {data && <Pagination {...data} withParam={withParam} />}
    </div>
  );
}
