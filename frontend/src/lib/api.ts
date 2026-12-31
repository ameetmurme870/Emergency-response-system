const isLocal =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const DEFAULT_API_BASE = isLocal
  ? 'http://localhost:8000'
  : 'https://emergency-response-system-k53j.onrender.com';
const DEFAULT_WS_BASE = isLocal
  ? 'ws://localhost:8000'
  : 'wss://emergency-response-system-k53j.onrender.com';

const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE;
const WS_BASE = import.meta.env.VITE_WS_BASE_URL || DEFAULT_WS_BASE;

export function getApiBase(): string {
  return API_BASE.replace(/\/$/, '');
}

export function getWsBase(): string {
  return WS_BASE.replace(/\/$/, '');
}

export function getToken(): string | null {
  return localStorage.getItem('safeguard_token');
}

export function setToken(token: string | null): void {
  if (token) {
    localStorage.setItem('safeguard_token', token);
  } else {
    localStorage.removeItem('safeguard_token');
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${getApiBase()}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    if (typeof data.detail === 'string') {
      message = data.detail;
    } else if (Array.isArray(data.detail)) {
      message = data.detail
        .map((item: { loc?: string[]; msg?: string }) =>
          item.msg ? `${item.loc?.slice(1).join('.') || 'field'}: ${item.msg}` : JSON.stringify(item)
        )
        .join(', ');
    }
    throw new Error(message);
  }
  return data as T;
}
