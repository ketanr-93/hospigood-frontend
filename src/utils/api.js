const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

let accessToken = null;
let refreshToken = null;
let onUnauthorized = null;

export function setTokens(tokens) {
  accessToken = tokens?.accessToken ?? null;
  refreshToken = tokens?.refreshToken ?? null;
  if (accessToken) localStorage.setItem('hospigood_access_token', accessToken);
  else localStorage.removeItem('hospigood_access_token');
  if (refreshToken) localStorage.setItem('hospigood_refresh_token', refreshToken);
  else localStorage.removeItem('hospigood_refresh_token');
}

export function loadTokens() {
  accessToken = localStorage.getItem('hospigood_access_token');
  refreshToken = localStorage.getItem('hospigood_refresh_token');
  return { accessToken, refreshToken };
}

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

class ApiError extends Error {
  constructor(message, statusCode, error) {
    super(message);
    this.statusCode = statusCode;
    this.error = error;
  }
}

async function request(path, { method = 'GET', body, skipAuth = false, isRetry = false } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (!skipAuth && accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (res.status === 401 && !skipAuth && !isRetry && refreshToken) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      return request(path, { method, body, skipAuth, isRetry: true });
    }
    onUnauthorized?.();
    throw new ApiError('Session expired', 401, 'Unauthorized');
  }

  const isJson = res.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(payload?.message ?? res.statusText, res.status, payload?.error);
  }

  // Paginated list endpoints carry `pagination` as a sibling of `data` (ResponseInterceptor,
  // backend §9.2) — surface both together as { items, pagination } so callers get one shape.
  if (payload?.pagination) {
    return { items: payload.data, pagination: payload.pagination };
  }

  return payload?.data;
}

async function tryRefresh() {
  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) return false;
    const payload = await res.json();
    setTokens(payload.data);
    return true;
  } catch {
    return false;
  }
}

async function uploadFile(path, formData) {
  // Bypasses request() deliberately — it hardcodes JSON Content-Type + JSON.stringify, both wrong
  // for FormData (the browser must set its own multipart boundary Content-Type; setting it
  // manually here would break the boundary).
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    body: formData,
  });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await res.json() : null;
  if (!res.ok) {
    throw new ApiError(payload?.message ?? res.statusText, res.status, payload?.error);
  }
  return payload?.data;
}

async function downloadFile(path, filename) {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!res.ok) throw new ApiError('Download failed', res.status, 'DownloadError');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  get: (path) => request(path),
  post: (path, body, opts) => request(path, { method: 'POST', body, ...opts }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  delete: (path) => request(path, { method: 'DELETE' }),
  downloadFile,
  uploadFile,
};

export { ApiError, API_BASE_URL };
