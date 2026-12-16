import axios, { isAxiosError } from 'axios';
import { create } from 'zustand';
import type { User } from '../types/account';

type Session = { user: User; accessToken: string };

/** Access token chỉ nằm trong bộ nhớ. ready là false tới khi biết người dùng đã đăng nhập hay chưa. */
type AuthState = { user: User | null; token: string | null; ready: boolean };

export const useAuth = create<AuthState>(() => ({ user: null, token: null, ready: false }));

export const setSession = ({ user, accessToken }: Session) => useAuth.setState({ user, token: accessToken, ready: true });
export const clearSession = () => useAuth.setState({ user: null, token: null, ready: true });

let pending: Promise<void> | undefined;

/** Đổi cookie lấy access token mới. Các lời gọi cùng lúc dùng chung một yêu cầu. */
export const refreshSession = () =>
  (pending ??= axios
    .post<Session | ''>('/api/v1/auth/refresh')
    .then(({ data }) => (data ? setSession(data) : clearSession()))
    .catch((error) => {
      // Mất mạng không có nghĩa là đã đăng xuất
      if (isAxiosError(error) && error.response?.status === 401) clearSession();
      else useAuth.setState({ ready: true });
    })
    .finally(() => {
      pending = undefined;
    }));
