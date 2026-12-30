const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const WS_BASE = import.meta.env.VITE_WS_BASE_URL || 'ws://localhost:8000';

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
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data as T;
}
