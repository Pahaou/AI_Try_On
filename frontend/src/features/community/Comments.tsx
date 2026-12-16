import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FormError, TextAreaField } from '../../components/Field';
import { LoadError } from '../../components/LoadError';
import { Pagination } from '../../components/Pagination';
import { ReportButton } from '../../components/ReportButton';
import { useApi } from '../../hooks/useApi';
import { useSubmit } from '../../hooks/useSubmit';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth';
import type { Page } from '../../types/admin';
import type { Comment } from '../../types/community';
import { formatDate } from '../../utils/format';
import { ActionButton } from '../admin/ActionButton';

export function Comments({ postId }: { postId: string }) {
  const user = useAuth((state) => state.user);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { query, withParam } = useUrlFilters(['page']);
  const { data, error, loading, retry, reload } = useApi<Page<Comment>>(`/posts/${postId}/comments?${query}`);
  const form = useSubmit(async ({ body }, element) => {
    await api.post(`/posts/${postId}/comments`, { body });
    element.reset();
    // Bình luận mới nằm ở trang đầu
    if (query.has('page')) navigate(pathname, { replace: true });
    else reload();
  });

  return (
    <section aria-labelledby="comments" className="mt-12 border-t border-line pt-8">
      <h2 id="comments" className="font-display text-2xl">Bình luận</h2>
      {user ? (
        <form onSubmit={form.onSubmit} className="mt-5 flex flex-col items-start gap-3 [&>div]:w-full">
          <TextAreaField label="Viết bình luận" name="body" required rows={3} maxLength={1000} />
          <FormError message={form.error} />
          <button type="submit" className="button primary" disabled={form.submitting}>Gửi bình luận</button>
        </form>
      ) : (
        <p className="mt-3">
          <Link to="/login" state={{ from: pathname }} className="text-link">Đăng nhập</Link> để bình luận.
        </p>
      )}
      <div className="mt-8">
        {error ? (
          <LoadError message="Chưa tải được bình luận." onRetry={retry} />
        ) : !data ? (
          <div role="status" aria-label="Đang tải bình luận" className="skeleton h-24" />
        ) : (
          <>
            <p role="status" className="text-sm text-muted">{data.total === 0 ? 'Chưa có bình luận nào.' : `${data.total} bình luận`}</p>
            <ul className={`divide-y divide-line ${loading ? 'opacity-50' : ''}`}>
              {data.items.map(({ id, body, createdAt, authorName, own }) => (
                <li key={id} className="py-4">
                  <p className="break-words text-sm text-muted">{authorName}, {formatDate(createdAt)}</p>
                  <p className="mt-1 whitespace-pre-line break-words leading-relaxed">{body}</p>
                  {own ? (
                    <div className="mt-2 flex">
                      <ActionButton label="Xóa bình luận" confirm="Xóa bình luận này?" action={() => api.delete(`/comments/${id}`).then(reload)} />
                    </div>
                  ) : (
                    <ReportButton target={{ commentId: id }} label={`bình luận của ${authorName}`} />
                  )}
                </li>
              ))}
            </ul>
            <Pagination {...data} withParam={withParam} />
          </>
        )}
      </div>
    </section>
  );
}
