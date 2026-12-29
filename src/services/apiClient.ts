const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(/\/+$/, '');

let accessToken: string | null = null;

export class ApiClientError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export function setApiAccessToken(token: string | null): void {
  accessToken = token;
}

export function getApiAccessToken(): string | null {
  return accessToken;
}

type ApiRequestOptions = Omit<RequestInit, 'headers'> & {
  headers?: HeadersInit;
  authenticated?: boolean;
};

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const { authenticated = true, headers: requestHeaders, ...requestOptions } = options;
  const headers = new Headers(requestHeaders);
  if (requestOptions.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authenticated && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...requestOptions,
    headers,
    credentials: 'include',
  });

  if (response.status === 204) return undefined as T;

  const responseBody = await response.text();
  let payload: unknown;
  if (responseBody) {
    try {
      payload = JSON.parse(responseBody) as unknown;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      payload = responseBody;
    }
  }

  if (!response.ok) {
    const detail = typeof payload === 'object' && payload !== null && 'detail' in payload
      ? payload.detail
      : undefined;
    const message = typeof detail === 'string'
      ? detail
      : typeof payload === 'string' && payload
        ? payload
        : `Request failed with status ${response.status}.`;
    throw new ApiClientError(message, response.status);
  }

  return payload as T;
}
