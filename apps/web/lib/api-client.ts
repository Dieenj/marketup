import axios from 'axios';

export const API_BASE_URL = (() => {
  const envUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, '');
  const fallback = 'http://localhost:3001/api';
  if (!envUrl) return fallback;
  return envUrl.endsWith('/api') ? envUrl : `${envUrl}/api`;
})();

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

declare module 'axios' {
  interface InternalAxiosRequestConfig {
    sellerAuth?: boolean; // request mang token seller do interceptor bên dưới gắn
  }
}

// Gắn token seller vào request — trừ khi request đã tự gửi token (API người mua: lib/buyer-api.ts)
api.interceptors.request.use(
  (config) => {
    if (typeof window !== 'undefined' && !config.headers.Authorization) {
      const token = localStorage.getItem('auth-storage')
        ? JSON.parse(localStorage.getItem('auth-storage')!).state?.token
        : null;

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
        config.sellerAuth = true;
      }
    }

    if (config.data instanceof FormData) {
      if (config.headers) {
        delete config.headers['Content-Type'];
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Token seller hết hạn (JWT_EXPIRES_IN) hoặc không còn hợp lệ: bất kỳ request nào của dashboard nhận 401
// thì báo cho dashboard để đăng xuất, thay vì để từng trang hiện lỗi riêng.
// Request của người mua tự gắn token riêng nên không bao giờ kích hoạt việc này.
const sellerUnauthorizedListeners = new Set<() => void>();

export function onSellerUnauthorized(listener: () => void) {
  sellerUnauthorizedListeners.add(listener);
  return () => {
    sellerUnauthorizedListeners.delete(listener);
  };
}

api.interceptors.response.use(undefined, (error) => {
  if (axios.isAxiosError(error) && error.response?.status === 401 && error.config?.sellerAuth) {
    sellerUnauthorizedListeners.forEach((listener) => listener());
  }
  return Promise.reject(error);
});

// Lỗi kiểm tra do client chủ động ném, message viết sẵn để hiển thị cho người dùng
export class UserFacingError extends Error {}

// Lấy thông báo lỗi để hiển thị:
// - lỗi API: `message` từ NestJS (chuỗi hoặc mảng); lỗi mạng của axios không có message dễ hiểu → fallback
// - UserFacingError (vd. biến thể thiếu giá) → dùng chính message đó
// - lỗi khác (bug lập trình) → fallback, không lộ message kỹ thuật
export function getErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ message?: string | string[] }>(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message) && message.length > 0) return message.join(', ');
    if (typeof message === 'string' && message) return message;
    return fallback;
  }
  if (error instanceof UserFacingError) return error.message;
  return fallback;
}

// Mã HTTP của lỗi API (undefined nếu là lỗi mạng / timeout)
export function getErrorStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

export default api;
