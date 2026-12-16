import { Link } from 'react-router-dom';
import { Pagination } from '../../components/Pagination';
import { POST_STATUS } from '../../features/admin/labels';
import { Loaded } from '../../features/admin/Loaded';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import type { Page, PostRow } from '../../types/admin';
import { formatDate } from '../../utils/format';

export function PostListPage() {
  usePageTitle('Quản lý Beauty Tips');
  const { query, withParam } = useUrlFilters(['page']);
  const request = useApi<Page<PostRow>>(`/admin/posts?${query}`);
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl">Beauty Tips</h1>
        <Link to="/admin/posts/new" className="button primary">Viết bài</Link>
      </div>
      <Loaded api={request}>
        {(data) => (
          <>
            <ul className="divide-y divide-line border-y border-line empty:hidden">
              {data.items.map(({ id, title, status, createdAt }) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-x-8 py-2">
                  <Link to={`/admin/posts/${id}`} className="text-link min-w-0 break-words text-base">{title}</Link>
                  <p className="text-sm text-muted">{POST_STATUS[status]}, {formatDate(createdAt)}</p>
                </li>
              ))}
            </ul>
            {data.items.length === 0 && <p className="py-6">Chưa có bài viết nào. Mục Beauty Tips trên trang chủ sẽ hiện khi có bài đầu tiên được đăng.</p>}
            <Pagination {...data} withParam={withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
