import axios, { AxiosError } from 'axios';
import { QueryClient } from '@tanstack/react-query';
import { useSession } from '../store/session';
import type { User } from '../types';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
  headers: { 'X-DesignOn': '1' },
  timeout: 60_000,
});
let accessToken: string | null = null;
let refreshPromise: Promise<User> | null = null;
let sessionGeneration = 0;
interface AuthResponse {
  accessToken: string;
  user: User;
}
export async function login(email: string, password: string /* , code?: string */) {
  const { data } = await api.post<AuthResponse>('/auth/login', { email, password /* , code */ });
  sessionGeneration++;
  accessToken = data.accessToken;
  queryClient.clear();
  // Login already establishes the session. Re-running bootstrap here would rotate
  // the cookie again and race an immediate page reload/navigation.
  queryClient.setQueryData(['session-bootstrap'], data.user);
  useSession.getState().setUser(data.user);
  return data.user;
}
export function refresh() {
  if (!refreshPromise) {
    const generation = sessionGeneration;
    refreshPromise = api
      .post<AuthResponse>('/auth/refresh')
      .then(({ data }) => {
        if (generation !== sessionGeneration) throw new Error('Session changed.');
        accessToken = data.accessToken;
        useSession.getState().setUser(data.user);
        return data.user;
      })
      .catch((error) => {
        if (generation === sessionGeneration) {
          accessToken = null;
          useSession.getState().setUser(null);
        }
        throw error;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}
export async function logout() {
  await api.post('/auth/logout');
  sessionGeneration++;
  accessToken = null;
  queryClient.clear();
  queryClient.setQueryData(['session-bootstrap'], null);
  useSession.getState().setUser(null);
}
api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});
api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const config = error.config as typeof error.config & { _retry?: boolean };
    if (
      error.response?.status === 401 &&
      config &&
      !config._retry &&
      !config.url?.startsWith('/auth/')
    ) {
      config._retry = true;
      await refresh();
      return api(config);
    }
    throw error;
  },
);
export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    if (data?.errors) return Object.values(data.errors).flat().join(' ');
    if (data?.title) return String(data.title);
    if (error.response?.status === 403) return 'You do not have permission to perform this action.';
    if (error.response?.status === 429)
      return 'Too many requests. Please wait a minute and try again.';
    return error.response
      ? 'The request could not be completed.'
      : 'Cannot reach the API. Check that the backend is running.';
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}
export async function download(
  path: string,
  filename: string,
  method: 'get' | 'post' = 'get',
  data?: unknown,
) {
  const response = await api
    .request({ url: path, method, data, responseType: 'blob' })
    .catch(async (error: unknown) => {
      if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
        try {
          error.response.data = JSON.parse(await error.response.data.text());
        } catch {
          /* Preserve the original HTTP error when the response is not JSON. */
        }
      }
      throw error;
    });
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
