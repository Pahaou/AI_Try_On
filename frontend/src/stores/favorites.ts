import { create } from 'zustand';
import { api } from '../services/api';

/** Id các sản phẩm yêu thích của người đang đăng nhập. */
export const useFavorites = create<{ ids: Set<string> }>(() => ({ ids: new Set() }));

export async function loadFavorites() {
  const { data } = await api.get<string[]>('/favorites/ids');
  useFavorites.setState({ ids: new Set(data) });
}

export const clearFavorites = () => useFavorites.setState({ ids: new Set() });

const setFavorite = (id: string, favorite: boolean) =>
  useFavorites.setState(({ ids }) => {
    const next = new Set(ids);
    if (favorite) next.add(id);
    else next.delete(id);
    return { ids: next };
  });

/** Hiện thay đổi ngay, hoàn lại nếu máy chủ từ chối. */
export async function toggleFavorite(id: string) {
  const favorite = !useFavorites.getState().ids.has(id);
  setFavorite(id, favorite);
  try {
    await api.request({ method: favorite ? 'PUT' : 'DELETE', url: `/favorites/${id}` });
  } catch (error) {
    setFavorite(id, !favorite);
    throw error;
  }
}
