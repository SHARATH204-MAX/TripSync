const TOKEN_KEY = 'tripsync_access_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function decodeJwtPayload(token) {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

let onUnauthorizedHandler = null;
export function setOnUnauthorized(handler) {
  onUnauthorizedHandler = handler;
}

async function parseErrorResponse(response) {
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      const data = await response.json();
      const message =
        data.message || data.error || `Request failed with status ${response.status}`;
      const fieldErrors = data.fieldErrors || {};
      return new ApiError(response.status, message, fieldErrors);
    } catch {
      return new ApiError(response.status, `Request failed with status ${response.status}`);
    }
  }
  try {
    const text = await response.text();
    return new ApiError(
      response.status,
      text || `Request failed with status ${response.status}`
    );
  } catch {
    return new ApiError(response.status, `Request failed with status ${response.status}`);
  }
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, skipAuth = false } = options;
  const token = getStoredToken();

  const finalHeaders = { ...headers };
  if (!skipAuth && token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }

  let finalBody = body;
  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
    finalBody = JSON.stringify(body);
  }

  const response = await fetch(path, {
    method,
    headers: finalHeaders,
    body: finalBody,
  });

  if (response.status === 401 && !skipAuth && onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return null;
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return response.json();
  }
  const text = await response.text();
  return text ? text : null;
}

export async function apiDownload(path, fallbackFilename = 'download') {
  const token = getStoredToken();
  const headers = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { method: 'GET', headers });
  if (response.status === 401 && onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') || '';
  let filename = fallbackFilename;
  const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const stdMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (utfMatch && utfMatch[1]) {
    filename = decodeURIComponent(utfMatch[1]);
  } else if (stdMatch && stdMatch[1]) {
    filename = stdMatch[1];
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
