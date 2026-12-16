import { Star } from 'lucide-react';
import type { ReviewStatus } from '../../types/account';

export const STATUS_LABELS: Record<ReviewStatus, string> = {
  PENDING: 'Đang chờ duyệt',
  PUBLISHED: 'Đã đăng',
  HIDDEN: 'Không được đăng'
};

export const RatingStars = ({ rating }: { rating: number }) => (
  <span role="img" aria-label={`${rating} trên 5 sao`} className="flex text-rose">
    {[1, 2, 3, 4, 5].map((value) => (
      <Star key={value} size={18} fill={value <= rating ? 'currentColor' : 'none'} aria-hidden="true" />
    ))}
  </span>
);
