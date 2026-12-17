import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { ReportButton } from '../components/ReportButton';
import { PageSkeleton } from '../components/RequireUser';
import { ActionButton } from '../features/admin/ActionButton';
import { Comments } from '../features/community/Comments';
import { LikeButton } from '../features/community/LikeButton';
import { PostForm } from '../features/community/PostForm';
import { PostImage } from '../features/community/PostImage';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { api } from '../services/api';
import { useAuth } from '../stores/auth';
import type { CommunityPost } from '../types/community';
import { formatDate } from '../utils/format';
import { NotFoundPage } from './NotFoundPage';

export function CommunityPostPage() {
  const { id } = useParams();
  const { user, ready } = useAuth();
  // Bài chờ duyệt chỉ người đăng xem được, nên chờ biết người xem là ai rồi mới tải
  if (!ready) return <PageSkeleton />;
  return <PostView key={`${id} ${user?.id}`} id={id!} />;
}

function PostView({ id }: { id: string }) {
  const { data: post, error, retry, reload } = useApi<CommunityPost | { kind: 'ARTICLE'; title: string }>(`/posts/${encodeURIComponent(id)}`);
  const [editing, setEditing] = useState(false);
  const navigate = useNavigate();
  usePageTitle(post?.title ?? 'Bài viết cộng đồng');

  if (error === 'NOT_FOUND' || post?.kind === 'ARTICLE') return <NotFoundPage title="Không tìm thấy bài viết" />;
  if (error) {
    return (
      <div className="container-page pt-12">
        <LoadError message="Chưa tải được bài viết. Kiểm tra kết nối rồi thử lại." onRetry={retry} />
      </div>
    );
  }
  if (!post) return <PageSkeleton />;

  const published = post.status === 'PUBLISHED';
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pt-6 lg:pt-10">
      <Link to="/community" className="text-link font-normal">Cộng đồng</Link>
      {!published && (
        <p role="status" className="mt-4 border-l-4 border-rose bg-beige p-3 text-sm">
          {post.status === 'PENDING' ? 'Bài đang chờ duyệt. Hiện chỉ mình bạn xem được.' : 'Bài không được đăng. Bạn có thể sửa để gửi duyệt lại.'}
        </p>
      )}
      {editing ? (
        <div className="mt-4">
          <PostForm
            post={post}
            onSaved={() => {
              setEditing(false);
              reload();
            }}
            onCancel={() => setEditing(false)}
          />
        </div>
      ) : (
        <article>
          <h1 className="mt-4 text-balance break-words font-display text-3xl leading-tight">{post.title ?? `Bài của ${post.authorName}`}</h1>
          <p className="mt-3 break-words text-sm text-muted">{post.authorName}, {formatDate(post.createdAt)}</p>
          <p className="mt-6 whitespace-pre-line break-words leading-relaxed">{post.body}</p>
          <PostImage post={post} />
        </article>
      )}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {published && <LikeButton post={post} />}
        {!post.own && <ReportButton target={{ postId: post.id }} label={`bài của ${post.authorName}`} />}
        {post.own && !editing && (
          <>
            <button type="button" className="button secondary" onClick={() => setEditing(true)}>Sửa bài</button>
            <ActionButton
              label="Xóa bài"
              confirm="Xóa bài này cùng mọi bình luận?"
              action={() => api.delete(`/posts/${post.id}`).then(() => navigate('/community', { replace: true }))}
            />
          </>
        )}
      </div>
      {published && <Comments postId={post.id} />}
    </div>
  );
}
