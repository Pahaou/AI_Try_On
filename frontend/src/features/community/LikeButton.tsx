import { ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth';
import type { CommunityPost } from '../../types/community';

export function LikeButton({ post }: { post: CommunityPost }) {
  const user = useAuth((state) => state.user);
  const [liked, setLiked] = useState(post.liked);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const count = post.likeCount + Number(liked) - Number(post.liked);

  async function onClick() {
    if (!user) return navigate('/login', { state: { from: pathname + search } });
    if (busy) return;
    setBusy(true);
    // Hiện thay đổi ngay, hoàn lại nếu máy chủ từ chối
    setLiked(!liked);
    await api.request({ method: liked ? 'DELETE' : 'PUT', url: `/posts/${post.id}/like` }).catch((error) => {
      console.error(error);
      setLiked(liked);
    });
    setBusy(false);
  }

  return (
    <button
      type="button"
      aria-pressed={liked}
      aria-label={`${count} lượt thích, bài của ${post.authorName}`}
      onClick={onClick}
      className="relative z-10 flex min-h-11 items-center gap-2 text-sm"
    >
      <ThumbsUp size={18} className="text-rose" fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
      {count} lượt thích
    </button>
  );
}
