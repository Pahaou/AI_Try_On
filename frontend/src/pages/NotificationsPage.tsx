import { Link } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { Pagination } from '../components/Pagination';
import { ActionButton } from '../features/admin/ActionButton';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { api } from '../services/api';
import { loadUnread } from '../stores/notifications';
import type { Page } from '../types/admin';
import type { Notification } from '../types/community';
import { formatDate } from '../utils/format';

const MESSAGES: Record<Notification['type'], string> = {
  POST_PUBLISHED: 'Bài của bạn đã được đăng',
  POST_HIDDEN: 'Bài của bạn không được đăng hoặc đã bị ẩn',
  POST_COMMENTED: 'Bài của bạn có bình luận mới',
  COMMENT_HIDDEN: 'Một bình luận của bạn đã bị ẩn'
};

export function NotificationsPage() {
  usePageTitle('Thông báo');
  const { query, withParam } = useUrlFilters(['page']);
  const { data, error, retry, reload } = useApi<Page<Notification> & { unread: number }>(`/notifications?${query}`);
  const markRead = (path = '') => api.patch(`/notifications${path}`, { read: true }).then(loadUnread);

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-8 lg:pt-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl lg:text-4xl">Thông báo</h1>
        {data && data.unread > 0 && <ActionButton label="Đánh dấu tất cả đã đọc" action={() => markRead().then(reload)} />}
      </div>
      {error ? (
        <LoadError message="Chưa tải được thông báo." onRetry={retry} />
      ) : !data ? (
        <div role="status" aria-label="Đang tải thông báo" className="skeleton h-48" />
      ) : data.total === 0 ? (
        <p>Bạn chưa có thông báo nào.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {data.items.map(({ id, type, createdAt, read, post }) => (
            <li key={id} className="py-4">
              <p className={read ? '' : 'font-semibold'}>{MESSAGES[type]}{!read && <span className="font-normal text-rose">, chưa đọc</span>}</p>
              {post && (
                <Link
                  to={`/community/${post.id}`}
                  // Không chờ: đánh dấu thất bại thì thông báo chỉ vẫn là chưa đọc
                  onClick={() => !read && void markRead(`/${id}`).catch(console.error)}
                  className="text-link min-w-0 font-normal [overflow-wrap:anywhere]"
                >
                  {post.label}
                </Link>
              )}
              <p className="text-sm text-muted">{formatDate(createdAt)}</p>
            </li>
          ))}
        </ul>
      )}
      {data && <Pagination {...data} withParam={withParam} />}
    </div>
  );
}
