import { Heart } from 'lucide-react';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../stores/auth';
import { toggleFavorite, useFavorites } from '../stores/favorites';

type Props = { product: { id: string; name: string }; className?: string };

export function FavoriteButton({ product, className = '' }: Props) {
  const user = useAuth((state) => state.user);
  const favorite = useFavorites((state) => state.ids.has(product.id));
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  async function onClick() {
    if (!user) return navigate('/login', { state: { from: pathname + search } });
    if (busy) return;
    setBusy(true);
    // Lỗi thì biểu tượng tự trở về trạng thái cũ
    await toggleFavorite(product.id).catch(console.error);
    setBusy(false);
  }

  return (
    <button
      type="button"
      aria-pressed={favorite}
      aria-label={`Yêu thích ${product.name}`}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center bg-white text-rose ${className}`}
    >
      <Heart size={20} fill={favorite ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );
}
