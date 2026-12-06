import i18n from '../i18n/index.js';
import { getStoredToken } from './auth.js';
import { expireSession } from './session.js';

const API_BASE_URL = '/api';

export class ApiError extends Error {
  constructor(message, { status = 0, code = '' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

async function readBody(response) {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

const CODE_MESSAGES = {
  ADMIN_ONLY: 'apiAdminOnly',
  USER_ALREADY_EXISTS: 'apiUserAlreadyExists',
  ADMIN_RATE_LIMITED: 'apiRateLimited',
};

function fallbackMessage(status) {
  if (status === 429) return i18n.t('apiRateLimited');
  return i18n.t('apiRequestFailed');
}

// The one way admin and teacher screens talk to the API. It never invents
// data: a failure is always thrown, and a 401 always ends the session.
export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new ApiError(i18n.t('apiNetworkError'), { code: 'NETWORK_ERROR' });
  }

  const data = await readBody(response);

  if (response.status === 401) {
    expireSession();
    throw new ApiError(i18n.t('sessionExpired'), { status: 401, code: 'SESSION_EXPIRED' });
  }

  if (!response.ok) {
    const translated = CODE_MESSAGES[data.code] ? i18n.t(CODE_MESSAGES[data.code]) : '';
    throw new ApiError(translated || data.error || fallbackMessage(response.status), {
      status: response.status,
      code: data.code || '',
    });
  }

  return data;
}
