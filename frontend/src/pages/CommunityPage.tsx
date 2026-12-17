import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { Pagination } from '../components/Pagination';
import { PageSkeleton } from '../components/RequireUser';
import { LikeButton } from '../features/community/LikeButton';
import { PostForm } from '../features/community/PostForm';
import { PostImage } from '../features/community/PostImage';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { useAuth } from '../stores/auth';
import type { Page } from '../types/admin';
import type { CommunityPost } from '../types/community';
import { formatDate } from '../utils/format';

export function CommunityPage() {
  usePageTitle('Cộng đồng');
  const { user, ready } = useAuth();
  // Danh sách cho biết người xem đã thích bài nào, nên chờ biết người đó là ai rồi mới tải
  if (!ready) return <PageSkeleton />;
  return (
    <div className="container-page pt-8 lg:pt-12">
      <h1 className="font-display text-3xl lg:text-4xl">Cộng đồng</h1>
      <p className="mt-3 max-w-prose leading-relaxed">Chia sẻ cách trang điểm, hỏi đáp và kinh nghiệm chọn màu.</p>
      <div className="my-8">{user ? <NewPost /> : <LoginToPost />}</div>
      <Feed key={user?.id} />
    </div>
  );
}

const LoginToPost = () => {
  const { pathname, search } = useLocation();
  return <p><Link to="/login" state={{ from: pathname + search }} className="text-link">Đăng nhập</Link> để viết bài.</p>;
};

function NewPost() {
  const [open, setOpen] = useState(false);
  const [sentId, setSentId] = useState('');
  return (
    <>
      <p role="status" className={sentId && 'mb-5 border-l-4 border-rose bg-beige px-4 py-1'}>
        {sentId && (
          <>Đã gửi bài, đang chờ duyệt. <Link to={`/community/${sentId}`} className="text-link">Xem bài của bạn</Link></>
        )}
      </p>
      {open ? (
        <PostForm
          onSaved={(id) => {
            setSentId(id);
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
        />
      ) : (
        <button type="button" className="button primary" onClick={() => setOpen(true)}>Viết bài</button>
      )}
    </>
  );
}

function Feed() {
  const { query, withParam } = useUrlFilters(['page']);
  const { data, error, loading, retry } = useApi<Page<CommunityPost>>(`/posts?kind=COMMUNITY&${query}`);
  if (error) return <LoadError message="Chưa tải được bài viết." onRetry={retry} />;
  if (!data) return <div role="status" aria-label="Đang tải bài viết" className="skeleton h-64" />;
  if (data.total === 0) return <p>Chưa có bài viết nào.</p>;
  return (
    <>
      <div className={`max-w-2xl divide-y divide-line border-y border-line ${loading ? 'opacity-50' : ''}`}>
        {data.items.map((post) => (
          <article key={post.id} className="relative py-6">
            <p className="break-words text-sm text-muted">{post.authorName}, {formatDate(post.createdAt)}</p>
            {post.title && <h2 className="mt-2 break-words font-display text-xl">{post.title}</h2>}
            <p className="mt-2 line-clamp-5 whitespace-pre-line break-words leading-relaxed">{post.body}</p>
            <PostImage post={post} />
            <div className="mt-2 flex flex-wrap gap-x-6">
              <LikeButton post={post} />
              {/* Cả bài bấm được, trừ nút thích */}
              <Link
                to={`/community/${post.id}`}
                aria-label={`Đọc bài của ${post.authorName}, ${post.commentCount} bình luận`}
                className="text-link font-normal after:absolute after:inset-0"
              >
                {post.commentCount} bình luận
              </Link>
            </div>
          </article>
        ))}
      </div>
      <Pagination {...data} withParam={withParam} />
    </>
  );
}
