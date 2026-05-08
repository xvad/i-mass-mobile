import axios, { AxiosError, AxiosInstance, AxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/config';

let currentToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  currentToken = token;
};

export const getAuthToken = () => currentToken;

const client: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

client.interceptors.request.use((config) => {
  if (currentToken) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Token ${currentToken}`;
  }
  return config;
});

export interface ApiSuccess<T> {
  ok: true;
  status: number;
  data: T;
  message?: string;
}

export interface ApiFailure {
  ok: false;
  status: number;
  message: string;
  errors?: Record<string, string[]>;
}

export type ApiResult<T> = ApiSuccess<T> | ApiFailure;

const unwrap = <T>(payload: any): T => {
  if (payload && typeof payload === 'object' && 'data' in payload) return payload.data as T;
  return payload as T;
};

const handleError = (err: unknown): ApiFailure => {
  const e = err as AxiosError<any>;
  const status = e.response?.status ?? 0;
  const body = e.response?.data;
  const message =
    body?.message || body?.detail || e.message || 'Error de conexión';
  const errors = body?.errors || body?.field_errors;
  return { ok: false, status, message, errors };
};

export const api = {
  async get<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResult<T>> {
    try {
      const r = await client.get(url, config);
      return { ok: true, status: r.status, data: unwrap<T>(r.data), message: r.data?.message };
    } catch (e) {
      return handleError(e);
    }
  },
  async post<T>(url: string, body?: any, config?: AxiosRequestConfig): Promise<ApiResult<T>> {
    try {
      const r = await client.post(url, body, config);
      return { ok: true, status: r.status, data: unwrap<T>(r.data), message: r.data?.message };
    } catch (e) {
      return handleError(e);
    }
  },
  async put<T>(url: string, body?: any, config?: AxiosRequestConfig): Promise<ApiResult<T>> {
    try {
      const r = await client.put(url, body, config);
      return { ok: true, status: r.status, data: unwrap<T>(r.data), message: r.data?.message };
    } catch (e) {
      return handleError(e);
    }
  },
  async patch<T>(url: string, body?: any, config?: AxiosRequestConfig): Promise<ApiResult<T>> {
    try {
      const r = await client.patch(url, body, config);
      return { ok: true, status: r.status, data: unwrap<T>(r.data), message: r.data?.message };
    } catch (e) {
      return handleError(e);
    }
  },
  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<ApiResult<T>> {
    try {
      const r = await client.delete(url, config);
      return { ok: true, status: r.status, data: unwrap<T>(r.data), message: r.data?.message };
    } catch (e) {
      return handleError(e);
    }
  },
};
