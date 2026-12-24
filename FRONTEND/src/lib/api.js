import { REQUEST_TIMEOUT_MS } from '@shared/rules';

/** status is 0 when the server could not be reached. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }

  get isTemporary() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

/** Calls the API and returns its JSON, or throws ApiError. path starts with '/', without '/api'. */
export async function api(path, { method = 'GET', body } = {}) {
  let response;
  let data;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    data = await response.json();
  } catch {
    // No connection, a timeout, or a Wi-Fi sign-in page answering with HTML instead of our JSON.
    throw new ApiError(0, 'OFFLINE', "Can't reach CampusOrbit right now.");
  }
  if (!response.ok) {
    throw new ApiError(response.status, data.error?.code ?? 'UNKNOWN', data.error?.message ?? 'Something went wrong.');
  }
  return data;
}
