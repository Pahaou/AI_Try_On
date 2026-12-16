import { Star } from 'lucide-react';
import { useState } from 'react';
import { FormError } from '../../components/Field';
import { useSubmit } from '../../hooks/useSubmit';
import { api, errorMessage } from '../../services/api';
import type { OwnReview } from '../../types/account';
import { STATUS_LABELS } from './RatingStars';

type Props = { productId: string; review?: OwnReview; onChange: () => void };

export function ReviewForm({ productId, review, onChange }: Props) {
  const [rating, setRating] = useState(review?.rating ?? 0);
  const [deleteError, setDeleteError] = useState('');
  const form = useSubmit(async ({ body }) => {
    const content = { rating, body };
    await (review ? api.patch(`/reviews/${review.id}`, content) : api.post('/reviews', { productId, ...content }));
    onChange();
  });

  async function remove() {
    try {
      await api.delete(`/reviews/${review!.id}`);
      onChange();
    } catch (error) {
      setDeleteError(errorMessage(error));
    }
  }

  return (
    <form onSubmit={form.onSubmit} className="flex max-w-prose flex-col gap-4 bg-beige p-5">
      <h3 className="font-semibold">{review ? 'Đánh giá của bạn' : 'Viết đánh giá'}</h3>
      <p role="status" className="text-sm">
        {review ? `${STATUS_LABELS[review.status]}. Khi sửa, đánh giá sẽ được duyệt lại.` : 'Đánh giá được duyệt trước khi hiện công khai.'}
      </p>
      <fieldset>
        <legend className="text-sm">Số sao</legend>
        <div className="flex">
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className="relative flex h-11 w-11 cursor-pointer items-center justify-center text-rose">
              <input
                type="radio"
                name="rating"
                value={value}
                required
                checked={rating === value}
                onChange={() => setRating(value)}
                className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span className="sr-only">{value} sao</span>
              <span aria-hidden="true" className="outline-2 outline-offset-4 outline-brown peer-focus-visible:outline">
                <Star fill={value <= rating ? 'currentColor' : 'none'} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="text-sm">
        Nhận xét (không bắt buộc)
        <textarea name="body" rows={4} maxLength={2000} defaultValue={review?.body ?? ''} className="field mt-1 py-2" />
      </label>
      <FormError message={form.error || deleteError} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="button primary" disabled={form.submitting}>{review ? 'Lưu thay đổi' : 'Gửi đánh giá'}</button>
        {review && <button type="button" className="button secondary" onClick={remove}>Xóa đánh giá</button>}
      </div>
    </form>
  );
}
