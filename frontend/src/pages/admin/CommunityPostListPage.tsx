import { Pagination } from '../../components/Pagination';
import { ActionButton } from '../../features/admin/ActionButton';
import { Loaded } from '../../features/admin/Loaded';
import { MODERATION_TABS, StatusTabs } from '../../features/admin/StatusTabs';
import { PostImage } from '../../features/community/PostImage';
import { useApi } from '../../hooks/useApi';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { api } from '../../services/api';
import type { CommunityPostRow, Page } from '../../types/admin';
import { formatDate } from '../../utils/format';

export function CommunityPostListPage() {
  usePageTitle('Duyệt bài cộng đồng');
  const { query, withParam } = useUrlFilters(['status', 'page']);
  const status = query.get('status') ?? 'PENDING';
  const request = useApi<Page<CommunityPostRow>>(`/admin/community-posts?${query}`);
  const moderate = ({ id, updatedAt }: CommunityPostRow, next: 'PUBLISHED' | 'HIDDEN') => async () => {
    await api.patch(`/admin/community-posts/${id}`, { status: next, updatedAt });
    request.reload();
  };
  return (
    <>
      <h1 className="font-display text-3xl">Bài cộng đồng</h1>
      <StatusTabs label="Trạng thái bài" tabs={MODERATION_TABS} current={status} withParam={withParam} />
      <Loaded api={request}>
        {(data) => (
          <>
            <p role="status" className="mb-2 text-sm text-muted">{data.total} bài</p>
            <ul className={`divide-y divide-line border-y border-line empty:hidden ${request.loading ? 'opacity-50' : ''}`}>
              {data.items.map((post) => (
                <li key={post.id} className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 py-4">
                  <div className="min-w-0 max-w-prose">
                    {post.title && <h2 className="break-words font-semibold">{post.title}</h2>}
                    <p className="break-words text-sm text-muted">{post.authorName}, {formatDate(post.createdAt)}</p>
                    <p className="mt-2 whitespace-pre-line break-words">{post.body}</p>
                    <PostImage post={post} />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {status !== 'PUBLISHED' && (
                      <ActionButton primary label="Duyệt" ariaLabel={`Duyệt bài của ${post.authorName}`} action={moderate(post, 'PUBLISHED')} />
                    )}
                    {status !== 'HIDDEN' && (
                      <ActionButton label="Ẩn" ariaLabel={`Ẩn bài của ${post.authorName}`} action={moderate(post, 'HIDDEN')} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {data.items.length === 0 && <p className="py-6">Không có bài nào ở mục này.</p>}
            <Pagination {...data} withParam={withParam} />
          </>
        )}
      </Loaded>
    </>
  );
}
