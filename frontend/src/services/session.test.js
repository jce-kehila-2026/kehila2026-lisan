// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  SESSION_EXPIRED_EVENT,
  decodeTokenPayload,
  installSessionGuard,
  isTokenExpired,
} from './session.js';

const b64url = (value) =>
  btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const makeJwt = (payload) => `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.sig`;
const nowSeconds = () => Math.floor(Date.now() / 1000);

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('token expiry', () => {
  it('decodes a JWT payload', () => {
    expect(decodeTokenPayload(makeJwt({ uid: 'u1', role: 'admin' }))).toMatchObject({ uid: 'u1', role: 'admin' });
  });

  it('treats a JWT whose exp has passed as expired', () => {
    expect(isTokenExpired(makeJwt({ exp: nowSeconds() - 60 }))).toBe(true);
  });

  it('treats a JWT whose exp is in the future as valid', () => {
    expect(isTokenExpired(makeJwt({ exp: nowSeconds() + 3600 }))).toBe(false);
  });

  it('leaves tokens it cannot read for the server to judge', () => {
    expect(isTokenExpired('dev-token')).toBe(false);
    expect(isTokenExpired(makeJwt({ uid: 'no-exp' }))).toBe(false);
    expect(isTokenExpired(null)).toBe(false);
  });
});

describe('session guard (global 401 handling)', () => {
  const setup = (status) => {
    const target = { fetch: vi.fn(async () => new Response('{}', { status })) };
    const onExpired = vi.fn();
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    installSessionGuard(target);
    localStorage.setItem('lisan-token', 'stale');
    localStorage.setItem('lisan-user', JSON.stringify({ id: 'u1', role: 'admin' }));
    return { target, onExpired, cleanup: () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired) };
  };

  it('ends the session when an authenticated API call returns 401', async () => {
    const { target, onExpired, cleanup } = setup(401);
    await target.fetch('/api/admin/users', { headers: { Authorization: 'Bearer stale' } });
    expect(onExpired).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('lisan-token')).toBeNull();
    expect(localStorage.getItem('lisan-user')).toBeNull();
    cleanup();
  });

  it('reads the bearer header from a Headers object too', async () => {
    const { target, onExpired, cleanup } = setup(401);
    await target.fetch('/api/progress', { headers: new Headers({ Authorization: 'Bearer stale' }) });
    expect(onExpired).toHaveBeenCalledTimes(1);
    cleanup();
  });

  it('does not end the session on a wrong-password login (401 from /api/auth)', async () => {
    const { target, onExpired, cleanup } = setup(401);
    await target.fetch('/api/auth/login', { method: 'POST', headers: { Authorization: 'Bearer stale' } });
    expect(onExpired).not.toHaveBeenCalled();
    expect(localStorage.getItem('lisan-token')).toBe('stale');
    cleanup();
  });

  it('ignores 401s for requests that carried no token', async () => {
    const { target, onExpired, cleanup } = setup(401);
    await target.fetch('/api/shared-chats/abc');
    expect(onExpired).not.toHaveBeenCalled();
    cleanup();
  });

  it('ignores other statuses and other hosts', async () => {
    const { target, onExpired, cleanup } = setup(403);
    await target.fetch('/api/admin/users', { headers: { Authorization: 'Bearer stale' } });
    expect(onExpired).not.toHaveBeenCalled();
    cleanup();

    const other = setup(401);
    await other.target.fetch('https://example.com/api/x', { headers: { Authorization: 'Bearer stale' } });
    expect(other.onExpired).not.toHaveBeenCalled();
    other.cleanup();
  });
});
