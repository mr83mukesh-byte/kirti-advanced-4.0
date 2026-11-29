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
    let payload = null;
    try { payload = await response.json(); } catch { /* Discord or proxy may return non-JSON errors. */ }
    const serverMessage = typeof payload?.error === 'string' ? payload.error : '';
    if (response.status === 401) {
      throw new ApiError('Authentication is required. Sign in with Discord to continue.', 401, 'unauthenticated');
    }
    if (response.status === 404) {
      throw new ApiError(serverMessage || 'This dashboard API endpoint was not found.', 404, 'missing');
    }
    if (response.status === 403) {
      throw new ApiError(serverMessage || 'You do not have permission to access this resource.', 403, 'forbidden');
    }
    if (response.status >= 500) {
      throw new ApiError(`The KIRTI backend returned HTTP ${response.status}. Please try again later.`, response.status, 'server');
    }
    throw new ApiError(serverMessage || `The dashboard API returned HTTP ${response.status}.`, response.status, 'server');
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
  getModeration: (id) => request(`/servers/${encodeURIComponent(id)}/moderation`),
  runModeration: (id, action, data) => request(`/servers/${encodeURIComponent(id)}/moderation/${encodeURIComponent(action)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  getAutoMod: (id) => request(`/servers/${encodeURIComponent(id)}/automod`),
  createAutoMod: (id, data) => request(`/servers/${encodeURIComponent(id)}/automod`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  deleteAutoMod: (id, ruleId) => request(`/servers/${encodeURIComponent(id)}/automod/${encodeURIComponent(ruleId)}`, { method: 'DELETE' }),
  getWelcome: (id) => request(`/servers/${encodeURIComponent(id)}/welcome`),
  saveWelcome: (id, settings) => request(`/servers/${encodeURIComponent(id)}/welcome`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) }),
  getLogging: (id) => request(`/servers/${encodeURIComponent(id)}/logging`),
  saveLogging: (id, settings) => request(`/servers/${encodeURIComponent(id)}/logging`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings) }),
  getStatus: () => request('/status'),
  setPresence: (status) => request('/presence', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }),
  beginDiscordLogin() {
    window.location.assign(`${API_ROOT}/auth/discord`);
  },
});
