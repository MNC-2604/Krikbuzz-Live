export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: string;
}

export interface AuthResponse {
  token: string;
  tokenType: string;
  user: AuthUser;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly isNetworkError: boolean;
  public readonly details?: string;

  constructor(message: string, status: number, isNetworkError = false, details?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.isNetworkError = isNetworkError;
    this.details = details;
  }
}

const TOKEN_KEY = 'krikbuzz-auth-token';
const USER_KEY = 'krikbuzz-auth-user';

function safeStorageGet(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

function safeStorageRemove(key: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function resolveApiBaseUrl(envOverride?: string): string {
  const fromEnv =
    envOverride ??
    (typeof import.meta !== 'undefined' && import.meta.env
      ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
      : undefined);
  const base = (fromEnv && fromEnv.trim()) || 'http://localhost:8080';
  return base.replace(/\/+$/, '');
}

export function resolveWsUrl(apiBaseUrl = resolveApiBaseUrl()): string {
  const wsBase = apiBaseUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  return `${wsBase}/ws-cricket`;
}

export class KrikbuzzApiClient {
  private baseUrl: string;
  private memoryToken: string | null = null;
  private memoryUser: AuthUser | null = null;

  constructor(baseUrl?: string) {
    this.baseUrl = resolveApiBaseUrl(baseUrl);
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  getToken(): string | null {
    return this.memoryToken ?? safeStorageGet(TOKEN_KEY);
  }

  getStoredUser(): AuthUser | null {
    if (this.memoryUser) return this.memoryUser;
    const raw = safeStorageGet(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }

  setSession(auth: AuthResponse): void {
    this.memoryToken = auth.token;
    this.memoryUser = auth.user;
    safeStorageSet(TOKEN_KEY, auth.token);
    safeStorageSet(USER_KEY, JSON.stringify(auth.user));
  }

  clearSession(): void {
    this.memoryToken = null;
    this.memoryUser = null;
    safeStorageRemove(TOKEN_KEY);
    safeStorageRemove(USER_KEY);
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const headers = new Headers(init.headers || {});
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }

    const token = this.getToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    let response: Response;
    try {
      response = await fetch(url, { ...init, headers });
    } catch (err) {
      throw new ApiError(
        'Backend unreachable (network error). Using local simulated mode if available.',
        0,
        true,
        err instanceof Error ? err.message : undefined,
      );
    }

    if (!response.ok) {
      let errorMessage = `Request failed (${response.status})`;
      try {
        const text = await response.text();
        if (text) {
          try {
            const parsed = JSON.parse(text) as { message?: string; error?: string };
            errorMessage = parsed.message || parsed.error || errorMessage;
          } catch {
            errorMessage = text;
          }
        }
      } catch {
        // ignore body read error
      }

      if (response.status === 401) {
        this.clearSession();
        throw new ApiError(errorMessage || 'Authentication required (401)', 401);
      }
      if (response.status === 403) {
        throw new ApiError(errorMessage || 'Access denied (403)', 403);
      }
      if (response.status === 404) {
        throw new ApiError(errorMessage || 'Resource not found (404)', 404);
      }
      throw new ApiError(errorMessage, response.status);
    }

    if (response.status === 204) {
      return undefined as T;
    }
    return (await response.json()) as T;
  }

  async signup(username: string, email: string, password: string): Promise<AuthResponse> {
    const auth = await this.request<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    });
    this.setSession(auth);
    return auth;
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const auth = await this.request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setSession(auth);
    return auth;
  }

  logout(): void {
    this.clearSession();
  }
}

export const apiClient = new KrikbuzzApiClient();
