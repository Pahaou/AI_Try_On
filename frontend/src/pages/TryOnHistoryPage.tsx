import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../components/Dialog';
import { LoadError } from '../components/LoadError';
import { Pagination } from '../components/Pagination';
import { ActionButton } from '../features/admin/ActionButton';
import { PostForm } from '../features/community/PostForm';
import { useApi } from '../hooks/useApi';
import { usePageTitle } from '../hooks/usePageTitle';
import { useUrlFilters } from '../hooks/useUrlFilters';
import { api } from '../services/api';
import type { Page } from '../types/admin';
import type { SavedResult, TryOnSession } from '../types/tryon';
import { formatDate } from '../utils/format';

const POST_REMAINS = 'Bài đã đăng trong Cộng đồng vẫn còn, muốn gỡ thì xóa bài đó.';

export function TryOnHistoryPage() {
  usePageTitle('Ảnh và lịch sử thử màu');
  const { query, withParam } = useUrlFilters(['page']);
  const results = useApi<Page<SavedResult>>(`/tryon/results?${query}`);
  // shortcut: chỉ hiện 48 lượt thử mới nhất (giới hạn một trang của API), thêm phân trang khi có người dùng cần xem cũ hơn
  const sessions = useApi<Page<TryOnSession>>('/tryon/sessions?limit=48');
  const remove = (path: string) => async () => {
    await api.delete(`/tryon/${path}`);
    results.reload();
    sessions.reload();
  };

  return (
    <div className="container-page pt-6 lg:pt-10">
      <Link to="/profile" className="text-link font-normal">Tài khoản</Link>
      <h1 className="mt-2 font-display text-3xl lg:text-4xl">Ảnh và lịch sử thử màu</h1>

      <section aria-label="Ảnh đã lưu" className="mt-10">
        <h2 className="mb-6 font-display text-2xl">Ảnh đã lưu</h2>
        {results.error ? (
          <LoadError message="Chưa tải được ảnh đã lưu." onRetry={results.retry} />
        ) : !results.data ? (
          <div role="status" aria-label="Đang tải ảnh đã lưu" className="skeleton h-72" />
        ) : results.data.total === 0 ? (
          <p>Bạn chưa lưu ảnh nào. <Link to="/try-on" className="text-link">Thử màu ảo</Link></p>
        ) : (
          <>
            <ul className={`grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 ${results.loading ? 'opacity-50' : ''}`}>
              {results.data.items.map((result) => (
                <SavedImage key={result.id} result={result} onDelete={remove(`results/${result.id}`)} />
              ))}
            </ul>
            <Pagination {...results.data} withParam={withParam} />
          </>
        )}
      </section>

      <section aria-label="Lịch sử thử" className="mt-14 border-t border-line pt-8">
        <h2 className="mb-6 font-display text-2xl">Lịch sử thử</h2>
        {sessions.error ? (
          <LoadError message="Chưa tải được lịch sử thử." onRetry={sessions.retry} />
        ) : !sessions.data ? (
          <div role="status" aria-label="Đang tải lịch sử thử" className="skeleton h-40" />
        ) : sessions.data.total === 0 ? (
          <p>Chưa có lượt thử nào.</p>
        ) : (
          <>
            <ul className="mb-8 max-w-3xl divide-y divide-line border-y border-line">
              {sessions.data.items.map(({ id, createdAt, savedCount, product, shade }) => (
                <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                  <span aria-hidden="true" className="h-8 w-8 shrink-0 border border-line" style={{ backgroundColor: shade.hexColor }} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/products/${product.slug}`} className="text-link break-words">{product.name}</Link>
                    <p className="break-words text-sm text-muted">
                      {shade.name}, {formatDate(createdAt)}{savedCount > 0 && `, ${savedCount} ảnh đã lưu`}
                    </p>
                  </div>
                  <ActionButton
                    label="Xóa"
                    ariaLabel={`Xóa lượt thử ${shade.name}`}
                    confirm={savedCount > 0 ? `Xóa lượt thử này cùng ${savedCount} ảnh đã lưu? ${POST_REMAINS}` : 'Xóa lượt thử này?'}
                    action={remove(`sessions/${id}`)}
                  />
                </li>
              ))}
            </ul>
            <div className="flex">
              <ActionButton
                label="Xóa toàn bộ lịch sử và ảnh"
                confirm={`Xóa toàn bộ lịch sử thử và mọi ảnh đã lưu? Không thể hoàn tác. ${POST_REMAINS}`}
                action={remove('sessions')}
              />
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function SavedImage({ result, onDelete }: { result: SavedResult; onDelete: () => Promise<void> }) {
  const { product, shade, imageUrl, input, createdAt } = result;
  return (
    <li className="min-w-0">
      <div className={`grid gap-2 ${input ? 'grid-cols-2' : ''}`}>
        {input && <Photo url={input.imageUrl} alt="Ảnh gốc" caption={`Trước, tự xóa ${formatDate(input.expiresAt)}`} />}
        <Photo url={imageUrl} alt={`Ảnh đã thử màu ${shade.name}`} caption="Sau" />
      </div>
      <p className="mt-3 break-words">
        <Link to={`/products/${product.slug}`} className="text-link">{product.name}</Link>
      </p>
      <p className="mb-3 break-words text-sm text-muted">{shade.name}, {formatDate(createdAt)}</p>
      <div className="flex flex-wrap gap-3">
        <ShareButton resultId={result.id} shadeName={shade.name} />
        <ActionButton label="Xóa ảnh" ariaLabel={`Xóa ảnh thử màu ${shade.name}`} confirm={`Xóa ảnh này? ${POST_REMAINS}`} action={onDelete} />
      </div>
    </li>
  );
}

const Photo = ({ url, alt, caption }: { url: string; alt: string; caption: string }) => (
  <figure className="min-w-0">
    <img src={url} alt={alt} className="aspect-[3/4] w-full bg-stage object-contain" />
    <figcaption className="mt-1 text-sm text-muted">{caption}</figcaption>
  </figure>
);

function ShareButton({ resultId, shadeName }: { resultId: string; shadeName: string }) {
  const [open, setOpen] = useState(false);
  const [postId, setPostId] = useState('');
  return (
    <>
      <button type="button" className="button primary" aria-label={`Chia sẻ ảnh thử màu ${shadeName}`} onClick={() => setOpen(true)}>Chia sẻ</button>
      {open && (
        <Dialog
          title="Chia sẻ lên Cộng đồng"
          onClose={() => {
            setOpen(false);
            setPostId('');
          }}
        >
          {(close) =>
            postId ? (
              <>
                <p role="status">
                  Đã gửi bài, đang chờ duyệt. <Link to={`/community/${postId}`} className="text-link">Xem bài của bạn</Link>
                </p>
                <button type="button" className="button primary mt-5" autoFocus onClick={close}>Đóng</button>
              </>
            ) : (
              <PostForm tryOnResultId={resultId} onSaved={setPostId} onCancel={close} />
            )
          }
        </Dialog>
      )}
    </>
  );
}
