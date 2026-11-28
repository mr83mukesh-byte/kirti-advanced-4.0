const API_ROOT = '/api/v1';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      credentials: 'include',
      headers: { Accept: 'application/json', ...options.headers },
    });
  } catch {
    throw new ApiError('Dashboard API is unavailable. Sign-in and live server data require the KIRTI backend.', 0);
  }

  if (!response.ok) {
    const messages = {
      401: 'Sign in with Discord to continue.',
      403: 'You do not have permission to access this resource.',
      404: 'This dashboard API endpoint is not available yet.',
    };
    throw new ApiError(messages[response.status] ?? `Dashboard API returned HTTP ${response.status}.`, response.status);
  }
  if (response.status === 204) return null;
  return response.json();
}

export const api = Object.freeze({
  getSession: () => request('/session'),
  getServers: () => request('/servers'),
  getOverview: (guildId) => request(`/servers/${encodeURIComponent(guildId)}/overview`),
  beginDiscordLogin() {
    // OAuth credentials and the authorization-code exchange belong on the backend only.
    window.location.assign(`${API_ROOT}/auth/discord`);
  },
});
