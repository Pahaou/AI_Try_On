import { create } from 'zustand';
import { api } from '../services/api';

/** Số thông báo chưa đọc của người đang đăng nhập. */
export const useUnread = create<{ count: number }>(() => ({ count: 0 }));

export async function loadUnread() {
  const { data } = await api.get<{ unread: number }>('/notifications?limit=1');
  useUnread.setState({ count: data.unread });
}

export const clearUnread = () => useUnread.setState({ count: 0 });
