import { logout } from './auth.js';

// Fired on window whenever the app decides the stored session is no longer
// valid. <SessionExpiryWatcher /> in App.jsx sends the user to the login page.
export const SESSION_EXPIRED_EVENT = 'lisan:session-expired';

export function decodeTokenPayload(token) {
  if (typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = decodeURIComponent(
      Array.from(atob(padded), (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''),
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// Only a readable JWT whose `exp` has passed counts as expired. Anything else
// is left for the server to judge: if it answers 401, the session guard below
// ends the session.
export function isTokenExpired(token, nowMs = Date.now()) {
  const payload = decodeTokenPayload(token);
  if (!payload || typeof payload.exp !== 'number') return false;
  return payload.exp * 1000 <= nowMs;
}

export function expireSession() {
  logout();
  window.dispatchEvent(new CustomEvent(SESSION_EXPIRED_EVENT));
}

function requestUrl(input) {
  if (typeof input === 'string') return input;
  if (input instanceof URL) return input.href;
  return input?.url || '';
}

function isOwnApiCall(input) {
  try {
    const url = new URL(requestUrl(input), window.location.origin);
    return url.origin === window.location.origin && url.pathname.startsWith('/api/');
  } catch {
    return false;
  }
}

// /api/auth/* answers 401 for a wrong password, which is not an expired session.
function isAuthEndpoint(input) {
  try {
    return new URL(requestUrl(input), window.location.origin).pathname.startsWith('/api/auth/');
  } catch {
    return false;
  }
}

function sentBearerToken(input, init) {
  const headers = init?.headers ?? input?.headers;
  if (!headers) return false;

  const value = typeof headers.get === 'function'
    ? headers.get('Authorization')
    : headers.Authorization ?? headers.authorization;

  return typeof value === 'string' && /^Bearer\s+\S+/.test(value);
}

// Patches fetch once so that every call site in the app (there are dozens of
// raw fetch calls) ends the session on a 401 instead of silently carrying on.
export function installSessionGuard(target = window) {
  if (target.__lisanSessionGuardInstalled) return;

  const originalFetch = target.fetch.bind(target);

  target.fetch = async (input, init) => {
    const response = await originalFetch(input, init);

    if (
      response.status === 401 &&
      isOwnApiCall(input) &&
      !isAuthEndpoint(input) &&
      sentBearerToken(input, init)
    ) {
      expireSession();
    }

    return response;
  };

  target.__lisanSessionGuardInstalled = true;
}
