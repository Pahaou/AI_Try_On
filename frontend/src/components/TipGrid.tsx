import { Link } from 'react-router-dom';
import type { TipSummary } from '../types/tips';
import { formatDate } from '../utils/format';

export const TipGrid = ({ tips, heading: Heading = 'h3' }: { tips: TipSummary[]; heading?: 'h2' | 'h3' }) => (
  <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
    {tips.map(({ id, title, slug, excerpt, createdAt, imageUrl }) => (
      <li key={id} className="relative min-w-0 border-t border-brown pt-4">
        {imageUrl && <img src={imageUrl} alt="" loading="lazy" className="mb-4 aspect-[3/2] w-full bg-nude object-cover" />}
        <time dateTime={createdAt} className="text-sm text-muted">{formatDate(createdAt)}</time>
        <Heading className="mt-2 break-words font-display text-xl">
          {/* Cả ô bấm được, nhưng trình đọc màn hình chỉ đọc tiêu đề */}
          <Link to={`/tips/${slug}`} className="underline-offset-4 after:absolute after:inset-0 hover:underline">{title}</Link>
        </Heading>
        <p className="mt-2 break-words leading-relaxed">{excerpt}</p>
      </li>
    ))}
  </ul>
);
