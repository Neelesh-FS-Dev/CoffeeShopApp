import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { config } from '../config';
import { storage } from '../services/storage';

/* Axios instance with:
 *  - Bearer access-token injection
 *  - automatic refresh-token rotation on 401 (single-flight)
 *  - a global "logout" callback the auth slice registers, so a failed refresh
 *    can boot the user back to the login screen. */

export const api: AxiosInstance = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 20000,
});

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

api.interceptors.request.use(async (req: InternalAxiosRequestConfig) => {
  const token = await storage.getAccessToken();
  if (token) req.headers.Authorization = `Bearer ${token}`;
  return req;
});

// Single-flight refresh so concurrent 401s don't all hit /refresh-token.
let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = await storage.getRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await axios.post(`${config.apiBaseUrl}/auth/refresh-token`, { refreshToken });
    const { accessToken, refreshToken: newRefresh } = res.data.data;
    await storage.setTokens(accessToken, newRefresh);
    return accessToken;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
    const status = error.response?.status;

    if (status === 401 && original && !original._retry && !original.url?.includes('/auth/')) {
      original._retry = true;
      if (!refreshing) refreshing = refreshAccessToken().finally(() => (refreshing = null));
      const newToken = await refreshing;
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      await storage.clearAuth();
      onUnauthorized?.();
    }
    return Promise.reject(error);
  }
);

/* Normalises API errors into a readable message for toasts/alerts. */
export function apiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    return (error.response?.data as { message?: string })?.message || error.message || 'Network error';
  }
  return (error as Error)?.message || 'Something went wrong';
}

/* Unwraps the standard { success, message, data } envelope. */
export function unwrap<T>(payload: { data: T }): T {
  return payload.data;
}
