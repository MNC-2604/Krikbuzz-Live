import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ApiError,
  KrikbuzzApiClient,
  resolveApiBaseUrl,
  resolveWsUrl,
} from '../src/services/apiClient.ts';

test('resolveApiBaseUrl and resolveWsUrl default to localhost:8080 and support overrides', () => {
  assert.equal(resolveApiBaseUrl(), 'http://localhost:8080');
  assert.equal(resolveApiBaseUrl('https://api.krikbuzz.live/'), 'https://api.krikbuzz.live');
  assert.equal(resolveWsUrl('http://localhost:8080'), 'ws://localhost:8080/ws-cricket');
  assert.equal(resolveWsUrl('https://api.krikbuzz.live'), 'wss://api.krikbuzz.live/ws-cricket');
});

test('signup, login, logout, and automatic Authorization header injection', async () => {
  const calls: Array<{ url: string; authHeader: string | null }> = [];
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    calls.push({ url: String(input), authHeader: headers.get('Authorization') });

    if (String(input).endsWith('/api/auth/signup')) {
      return new Response(
        JSON.stringify({
          token: 'jwt-signup-token',
          tokenType: 'Bearer',
          user: { id: 'u1', username: 'fan1', email: 'fan1@example.com', role: 'FAN' },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (String(input).endsWith('/api/auth/login')) {
      return new Response(
        JSON.stringify({
          token: 'jwt-login-token',
          tokenType: 'Bearer',
          user: { id: 'u1', username: 'fan1', email: 'fan1@example.com', role: 'FAN' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const client = new KrikbuzzApiClient('http://localhost:8080');
    const signupRes = await client.signup('fan1', 'fan1@example.com', 'Password123!');
    assert.equal(signupRes.token, 'jwt-signup-token');
    assert.equal(client.getToken(), 'jwt-signup-token');

    await client.request('/api/users/me');
    assert.equal(calls[1].authHeader, 'Bearer jwt-signup-token');

    const loginRes = await client.login('fan1@example.com', 'Password123!');
    assert.equal(loginRes.token, 'jwt-login-token');

    client.logout();
    assert.equal(client.getToken(), null);
    assert.equal(client.getStoredUser(), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('handles 401, 403, 404, 422, 429, and network errors cleanly', async () => {
  const originalFetch = globalThis.fetch;

  const mockStatus = (status: number, body: unknown) => {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;
  };

  try {
    const client = new KrikbuzzApiClient('http://localhost:8080');
    client.setSession({
      token: 'stale-jwt',
      tokenType: 'Bearer',
      user: { id: 'u1', username: 'fan1', email: 'fan1@example.com', role: 'FAN' },
    });

    // 401 clears session
    mockStatus(401, { message: 'Invalid credentials' });
    await assert.rejects(
      () => client.request('/api/users/me'),
      (err: unknown) => err instanceof ApiError && err.status === 401 && !err.isNetworkError,
    );
    assert.equal(client.getToken(), null);

    // 403, 404, 422, 429
    for (const code of [403, 404, 422, 429]) {
      mockStatus(code, { message: `Error ${code}` });
      await assert.rejects(
        () => client.request('/api/test'),
        (err: unknown) => err instanceof ApiError && err.status === code,
      );
    }

    // Network error
    globalThis.fetch = (async () => {
      throw new TypeError('Failed to fetch');
    }) as typeof fetch;
    await assert.rejects(
      () => client.request('/api/health'),
      (err: unknown) => err instanceof ApiError && err.isNetworkError === true && err.status === 0,
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
