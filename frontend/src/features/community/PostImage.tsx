type Props = { post: { imageUrl?: string | null; authorName: string } };

/** Ảnh thử màu được chia sẻ kèm bài, nếu có. */
export const PostImage = ({ post: { imageUrl, authorName } }: Props) =>
  imageUrl ? (
    <img src={imageUrl} alt={`Ảnh thử màu của ${authorName}`} loading="lazy" className="mt-4 h-80 max-w-full bg-stage object-contain" />
  ) : null;
