import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface User {
  id: string;
  email: string;
  name: string;
  role: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: User, token: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      setAuth: (user, token) => set({ user, token, isAuthenticated: true }),
      logout: () => set({ user: null, token: null, isAuthenticated: false }),
    }),
    {
      name: 'auth-storage',
    },
  ),
);

// Đăng xuất người bán (nút Log out, hoặc token hết hạn/không hợp lệ giữa phiên).
// Xoá token trước để các trang dashboard thôi render, rồi xoá cache để dữ liệu shop cũ
// không còn khi người khác đăng nhập trên cùng máy — không cần tải lại cả trang.
export function useSellerSignOut() {
  const router = useRouter();
  const queryClient = useQueryClient();
  return useCallback(() => {
    useAuthStore.getState().logout();
    queryClient.clear();
    router.replace('/login');
  }, [router, queryClient]);
}
