import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';

const ACCESS_TOKEN_KEY = 'tashkent_access_token';
const REFRESH_TOKEN_KEY = 'tashkent_refresh_token';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || '';

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export function unwrapList<T>(data: T[] | PaginatedResponse<T>): T[] {
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

export async function getAccessToken(): Promise<string | null> {
  return AsyncStorage.getItem(ACCESS_TOKEN_KEY);
}

export async function setAuthTokens(
  access: string,
  refresh?: string
): Promise<void> {
  await AsyncStorage.setItem(ACCESS_TOKEN_KEY, access);
  if (refresh) {
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, refresh);
  }
}

export async function clearAuthTokens(): Promise<void> {
  await AsyncStorage.multiRemove([ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY]);
}

let onAuthFailureCallback: (() => void) | null = null;

export function setOnAuthFailure(cb: (() => void) | null): void {
  onAuthFailureCallback = cb;
}

function extractErrorMessage(body: unknown, status: number): string {
  if (!body || typeof body !== 'object') {
    return `Request failed (${status})`;
  }
  const obj = body as Record<string, unknown>;
  if (typeof obj.detail === 'string') return obj.detail;
  if (typeof obj.message === 'string') return obj.message;
  for (const [, val] of Object.entries(obj)) {
    if (Array.isArray(val) && typeof val[0] === 'string') return val[0];
    if (typeof val === 'string') return val;
  }
  return `Request failed (${status})`;
}

let inFlightRefresh: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const refresh = await AsyncStorage.getItem(REFRESH_TOKEN_KEY);
      if (!refresh) return null;

      const res = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      });

      if (!res.ok) {
        logger.warn(
          'Auth',
          `Token refresh failed (${res.status}), clearing tokens`
        );
        await clearAuthTokens();
        return null;
      }

      const data = (await res.json()) as { access?: string };
      if (data.access) {
        logger.info('Auth', 'Access token refreshed');
        await AsyncStorage.setItem(ACCESS_TOKEN_KEY, data.access);
        return data.access;
      }
      return null;
    } catch (err: any) {
      logger.warn(
        'Auth',
        `Token refresh network error: ${err?.message || 'Unknown error'}`
      );
      return null;
    }
  })().finally(() => {
    inFlightRefresh = null;
  });

  return inFlightRefresh;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is not configured in .env');
  }
  const { skipAuth = false, headers, ...rest } = options;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const isFormData =
    typeof FormData !== 'undefined' && rest.body instanceof FormData;

  const makeHeaders = async (tokenOverride?: string | null) => {
    const token = skipAuth ? null : (tokenOverride ?? (await getAccessToken()));
    return {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(headers || {}),
    };
  };

  const method = (rest.method || 'GET').toUpperCase();
  const startedAt = Date.now();
  logger.info('API', `-> ${method} ${url} (auth=${skipAuth ? 'skip' : 'bearer'})`);

  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: await makeHeaders(),
    });
  } catch (networkErr: any) {
    const elapsedMs = Date.now() - startedAt;
    const msg = networkErr?.message || 'Network/CORS request failed';
    logger.error('API', `Network/CORS failure on ${method} ${url} (${elapsedMs}ms): ${msg}`);
    throw new Error(msg);
  }

  if (res.status === 401 && !skipAuth) {
    logger.info('API', `401 on ${method} ${normalizedPath}, attempting token refresh`);
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      res = await fetch(url, {
        ...rest,
        headers: await makeHeaders(nextToken),
      });
    }
    if (res.status === 401) {
      await clearAuthTokens();
      onAuthFailureCallback?.();
    }
  }

  const text = await res.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }

  const elapsedMs = Date.now() - startedAt;
  if (!res.ok) {
    const errMsg = extractErrorMessage(parsed, res.status);
    logger.error('API', `${method} ${normalizedPath} -> ${res.status} (${elapsedMs}ms): ${errMsg}`);
    throw new Error(errMsg);
  }

  logger.info('API', `${method} ${normalizedPath} -> ${res.status} (${elapsedMs}ms)`);
  return parsed as T;
}

