// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiRequest } from './apiClient.js';
import { SESSION_EXPIRED_EVENT } from './session.js';

const respond = (status, body, { json = true } = {}) =>
  vi.stubGlobal('fetch', vi.fn(async () => new Response(json ? JSON.stringify(body) : body, { status })));

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('apiRequest', () => {
  it('sends the stored token and returns the parsed body', async () => {
    localStorage.setItem('lisan-token', 'tok');
    respond(200, { users: [] });
    await expect(apiRequest('/admin/users')).resolves.toEqual({ users: [] });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/admin/users');
    expect(init.headers.Authorization).toBe('Bearer tok');
  });

  it('turns a 401 into a SESSION_EXPIRED error and ends the session', async () => {
    localStorage.setItem('lisan-token', 'tok');
    localStorage.setItem('lisan-user', '{"role":"admin"}');
    const onExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    respond(401, { error: 'Invalid or expired token' });

    const error = await apiRequest('/admin/users').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('SESSION_EXPIRED');
    expect(error.status).toBe(401);
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('lisan-token')).toBeNull();
    window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  });

  it('keeps the server error message and code', async () => {
    respond(400, { error: 'level must be one of A1, A2', code: 'INVALID_LEVEL' });
    const error = await apiRequest('/admin/users', { method: 'POST' }).catch((e) => e);
    expect(error.status).toBe(400);
    expect(error.code).toBe('INVALID_LEVEL');
    expect(error.message).toBe('level must be one of A1, A2');
  });

  it('translates the server codes admins actually hit', async () => {
    respond(403, { error: 'Only an admin can manage admin accounts', code: 'ADMIN_ONLY' });
    const error = await apiRequest('/admin/users', { method: 'POST' }).catch((e) => e);
    expect(error.code).toBe('ADMIN_ONLY');
    expect(error.message).not.toBe('Only an admin can manage admin accounts');
    expect(error.message.length).toBeGreaterThan(0);
  });

  it('does not crash on a non-JSON error page', async () => {
    respond(502, '<html>Bad Gateway</html>', { json: false });
    const error = await apiRequest('/admin/users').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(502);
  });

  it('reports a network failure as an ApiError', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const error = await apiRequest('/admin/users').catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('NETWORK_ERROR');
  });
});
