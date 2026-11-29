export class ApiError extends Error {
  constructor(message, status, kind = 'server') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.kind = kind;
  }
}

const API_ROOT = '/api/v1';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      credentials: 'include',
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch {
    throw new ApiError(
      'Dashboard API is unavailable. Check the KIRTI backend connection and try again.',
      0,
      'network',
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new ApiError('Authentication is required. Sign in with Discord to continue.', 401, 'unauthenticated');
    }
    if (response.status === 404) {
      throw new ApiError('This dashboard API endpoint is not available yet.', 404, 'missing');
    }
    if (response.status === 403) {
      throw new ApiError('You do not have permission to access this resource.', 403, 'forbidden');
    }
    if (response.status >= 500) {
      throw new ApiError(`The KIRTI backend returned HTTP ${response.status}. Please try again later.`, response.status, 'server');
    }
    throw new ApiError(`The dashboard API returned HTTP ${response.status}.`, response.status, 'server');
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new ApiError('The dashboard API returned an unexpected response format.', response.status, 'server');
  }

  return response.json();
}

export const api = Object.freeze({
  getSession: () => request('/session'),
  getServers: () => request('/servers'),
  getOverview: (guildId) => request(`/servers/${encodeURIComponent(guildId)}/overview`),
  logout: () => request('/logout', { method: 'POST' }),
  beginDiscordLogin() {
    window.location.assign(`${API_ROOT}/auth/discord`);
  },
});
