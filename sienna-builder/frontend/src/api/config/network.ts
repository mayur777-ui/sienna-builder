import axios, { AxiosRequestConfig } from 'axios';

const instance = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
});

instance.interceptors.response.use(
  (res) => res,
  (error) => {
    const message =
      error.response?.data?.error?.message ??
      error.message ??
      'Network error';
    // Preserve HTTP status / axios code so callers can branch on them (e.g. 401),
    // while keeping the same Error contract (.message) the app already relies on.
    const apiError = new Error(message) as Error & {
      status?: number;
      code?: string;
    };
    apiError.status = error.response?.status;
    apiError.code = error.code;
    return Promise.reject(apiError);
  }
);

export interface RequestConfig<D = unknown> extends AxiosRequestConfig<D> {
  url: string;
}

export async function request<T, D = unknown>(config: RequestConfig<D>): Promise<T> {
  const response = await instance.request<T>(config);
  return response.data;
}
