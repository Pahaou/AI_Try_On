import { Link, useParams } from 'react-router-dom';
import { LoadError } from '../components/LoadError';
import { PageSkeleton } from '../components/RequireUser';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import type { Tip } from '../types/tips';
import { formatDate } from '../utils/format';
import { NotFoundPage } from './NotFoundPage';

export function TipPage() {
  const { slug } = useParams();
  const { data: tip, error, loading, retry } = useApi<Tip>(`/posts/${encodeURIComponent(slug!)}`);
  usePageTitle(tip?.title);

  if (loading) return <PageSkeleton />;
  if (error === 'NOT_FOUND' || tip?.kind === 'COMMUNITY') return <NotFoundPage title="Không tìm thấy bài viết" />;
  if (!tip) {
    return (
      <div className="container-page pt-12">
        <LoadError message="Chưa tải được bài viết. Kiểm tra kết nối rồi thử lại." onRetry={retry} />
      </div>
    );
  }
  return (
    <article className="mx-auto w-full max-w-2xl px-5 pt-6 lg:pt-10">
      <Link to="/tips" className="text-link font-normal">Beauty Tips</Link>
      <h1 className="mt-4 text-balance break-words font-display text-3xl leading-tight lg:text-4xl lg:leading-tight">{tip.title}</h1>
      <time dateTime={tip.createdAt} className="mt-3 block text-sm text-muted">{formatDate(tip.createdAt)}</time>
      {tip.imageUrl && <img src={tip.imageUrl} alt="" className="mt-8 aspect-[3/2] w-full bg-nude object-cover" />}
      <p className="mt-8 whitespace-pre-line break-words text-lg leading-relaxed">{tip.body}</p>
    </article>
  );
}
