import 'dotenv/config';
import express from 'express';
import Database from 'better-sqlite3';
import { createHash, randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { loggingStore, LOG_EVENT_TYPES } from '../../src/database/logging.js';
import { welcomeGoodbyeStore } from '../../src/database/welcomeGoodbye.js';
import { runtimeStore } from '../../src/database/runtime.js';

const required = ['DISCORD_CLIENT_ID', 'DISCORD_CLIENT_SECRET', 'DASHBOARD_REDIRECT_URI', 'DASHBOARD_TOKEN_ENCRYPTION_KEY', 'DISCORD_TOKEN'];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}
const encryptionKey = Buffer.from(process.env.DASHBOARD_TOKEN_ENCRYPTION_KEY, 'hex');
if (encryptionKey.length !== 32) throw new Error('DASHBOARD_TOKEN_ENCRYPTION_KEY must be 64 hexadecimal characters (32 bytes).');

const dataDir = path.resolve(process.env.KIRTI_DATA_DIR || 'data');
mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, 'kirti.sqlite3'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS dashboard_sessions (
    session_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    global_name TEXT,
    avatar TEXT,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    token_expires_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS dashboard_oauth_states (
    state_hash TEXT PRIMARY KEY,
    code_verifier TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );
`);

const insertState = db.prepare('INSERT INTO dashboard_oauth_states (state_hash, code_verifier, expires_at) VALUES (?, ?, ?)');
const takeState = db.prepare('SELECT code_verifier, expires_at FROM dashboard_oauth_states WHERE state_hash = ?');
const deleteState = db.prepare('DELETE FROM dashboard_oauth_states WHERE state_hash = ?');
const consumeState = db.transaction((stateHash) => {
  const stored = takeState.get(stateHash);
  deleteState.run(stateHash);
  return stored;
});
const insertSession = db.prepare(`INSERT INTO dashboard_sessions
  (session_hash, user_id, username, global_name, avatar, access_token, refresh_token, token_expires_at, expires_at, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
const findSession = db.prepare('SELECT * FROM dashboard_sessions WHERE session_hash = ? AND expires_at > ?');
const updateTokens = db.prepare('UPDATE dashboard_sessions SET access_token = ?, refresh_token = ?, token_expires_at = ? WHERE session_hash = ?');
const deleteSession = db.prepare('DELETE FROM dashboard_sessions WHERE session_hash = ?');
const cleanupExpired = db.transaction((now) => {
  db.prepare('DELETE FROM dashboard_oauth_states WHERE expires_at <= ?').run(now);
  db.prepare('DELETE FROM dashboard_sessions WHERE expires_at <= ?').run(now);
});
cleanupExpired(Date.now());

const hash = (value) => createHash('sha256').update(value).digest('hex');
function encrypt(value) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((part) => part.toString('base64url')).join('.');
}
function decrypt(value) {
  const [iv, tag, data] = value.split('.').map((part) => Buffer.from(part, 'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge,
  };
}
function getCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() === name) {
      try { return decodeURIComponent(part.slice(index + 1).trim()); }
      catch { return null; }
    }
  }
  return null;
}
async function discordRequest(url, options = {}) {
  const response = await fetch(url, options);
  if (!response.ok) {
    const error = new Error(`Discord API returned HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}
async function refreshAccessToken(session, sessionHash) {
  if (session.token_expires_at > Date.now() + 60_000) return session;
  const body = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    client_secret: process.env.DISCORD_CLIENT_SECRET,
    grant_type: 'refresh_token',
    refresh_token: decrypt(session.refresh_token),
  });
  const tokens = await discordRequest('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!tokens?.access_token || !tokens?.refresh_token || !Number.isFinite(tokens.expires_in)) {
    throw new Error('Discord returned an invalid token refresh response.');
  }
  const encryptedAccessToken = encrypt(tokens.access_token);
  const encryptedRefreshToken = encrypt(tokens.refresh_token);
  const tokenExpiresAt = Date.now() + tokens.expires_in * 1000;
  updateTokens.run(encryptedAccessToken, encryptedRefreshToken, tokenExpiresAt, sessionHash);
  return { ...session, access_token: encryptedAccessToken, refresh_token: encryptedRefreshToken, token_expires_at: tokenExpiresAt };
}
async function getCurrentUserGuilds(session, sessionHash) {
  const fresh = await refreshAccessToken(session, sessionHash);
  const token = decrypt(fresh.access_token);
  const guilds = await discordRequest('https://discord.com/api/v10/users/@me/guilds', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return guilds.filter((guild) => {
    if (guild.owner) return true;
    try {
      const permissions = BigInt(guild.permissions || '0');
      return (permissions & ((1n << 3n) | (1n << 5n))) !== 0n;
    } catch {
      return false;
    }
  });
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

function requireSession(req, res, next) {
  try {
    const raw = getCookie(req, 'kirti_session');
    if (!raw || !/^[a-f0-9]{64}$/.test(raw)) return res.status(401).json({ authenticated: false });
    const sessionHash = hash(raw);
    const session = findSession.get(sessionHash, Date.now());
    if (!session) {
      res.clearCookie('kirti_session', cookieOptions(0));
      return res.status(401).json({ authenticated: false });
    }
    req.dashboardSession = session;
    req.sessionHash = sessionHash;
    next();
  } catch {
    return res.status(500).json({ error: 'Unable to read dashboard session.' });
  }
}

app.get('/api/v1/auth/discord', (req, res) => {
  const state = randomBytes(32).toString('hex');
  const verifier = randomBytes(48).toString('base64url');
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const now = Date.now();
  cleanupExpired(now);
  insertState.run(hash(state), verifier, now + 10 * 60 * 1000);
  const url = new URL('https://discord.com/oauth2/authorize');
  url.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: 'code',
    redirect_uri: process.env.DASHBOARD_REDIRECT_URI,
    scope: 'identify guilds',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();
  res.redirect(url.toString());
});

app.get('/api/v1/auth/callback', async (req, res) => {
  const { code, state, error } = req.query;
  if (error) return res.status(400).send('Discord sign-in was cancelled. You may close this page.');
  if (typeof code !== 'string' || typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state)) {
    return res.status(400).send('Invalid Discord OAuth callback.');
  }
  const stateHash = hash(state);
  const stored = consumeState(stateHash);
  if (!stored || stored.expires_at < Date.now()) return res.status(400).send('Discord sign-in expired. Please try again.');
  try {
    const tokens = await discordRequest('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: 'authorization_code',
        code,
        redirect_uri: process.env.DASHBOARD_REDIRECT_URI,
        code_verifier: stored.code_verifier,
      }),
    });
    const user = await discordRequest('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!user?.id || !user?.username || !tokens?.access_token || !tokens?.refresh_token || !Number.isFinite(tokens.expires_in)) {
      return res.status(502).send('Discord did not return a valid account or token response.');
    }
    const sessionId = randomBytes(32).toString('hex');
    const now = Date.now();
    insertSession.run(
      hash(sessionId), user.id, user.username, user.global_name || null, user.avatar || null,
      encrypt(tokens.access_token), encrypt(tokens.refresh_token), now + tokens.expires_in * 1000,
      now + 7 * 24 * 60 * 60 * 1000, now,
    );
    res.cookie('kirti_session', sessionId, cookieOptions(7 * 24 * 60 * 60 * 1000));
    res.redirect(process.env.DASHBOARD_FRONTEND_URL || '/');
  } catch (error) {
    console.error('[KIRTI Dashboard] OAuth callback failed:', error.message);
    res.status(502).send('Discord sign-in failed. Please return to the dashboard and try again.');
  }
});

app.get('/api/v1/session', requireSession, (req, res) => {
  res.json({
    authenticated: true,
    user: {
      id: req.dashboardSession.user_id,
      username: req.dashboardSession.username,
      global_name: req.dashboardSession.global_name,
      avatar: req.dashboardSession.avatar,
    },
  });
});

app.get('/api/v1/servers', requireSession, async (req, res) => {
  try {
    const guilds = await getCurrentUserGuilds(req.dashboardSession, req.sessionHash);
    res.set('Cache-Control', 'no-store');
    res.json({
      servers: guilds.map((guild) => ({
        id: guild.id,
        name: guild.name,
        iconUrl: guild.icon ? `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128` : null,
        memberCount: null,
      })),
    });
  } catch (error) {
    console.error('[KIRTI Dashboard] Server lookup failed:', error.message);
    res.status(502).json({ error: 'Unable to verify Discord server permissions right now.' });
  }
});

app.get('/api/v1/servers/:guildId/overview', requireSession, async (req, res) => {
  if (!/^\d{17,20}$/.test(req.params.guildId)) return res.status(400).json({ error: 'Invalid server ID.' });
  try {
    const guilds = await getCurrentUserGuilds(req.dashboardSession, req.sessionHash);
    if (!guilds.some((guild) => guild.id === req.params.guildId)) return res.status(403).json({ error: 'Manage Server or Administrator permission is required.' });
    const guild = await discordRequest(`https://discord.com/api/v10/guilds/${req.params.guildId}?with_counts=true`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
    });
    res.set('Cache-Control', 'no-store');
    res.json({
      server: { id: guild.id, name: guild.name, memberCount: guild.approximate_member_count ?? null },
      bot: { present: true },
    });
  } catch (error) {
    if (error.status === 403 || error.status === 404) return res.status(409).json({ error: 'KIRTI is not in this server or cannot access it.' });
    console.error('[KIRTI Dashboard] Overview lookup failed:', error.message);
    res.status(502).json({ error: 'Unable to load server overview right now.' });
  }
});


async function authorizeGuild(req, guildId) {
  if (!/^\d{17,20}$/.test(guildId)) {
    const error = new Error('Invalid server ID.'); error.status = 400; throw error;
  }
  const guilds = await getCurrentUserGuilds(req.dashboardSession, req.sessionHash);
  if (!guilds.some((guild) => guild.id === guildId)) {
    const error = new Error('Manage Server or Administrator permission is required.'); error.status = 403; throw error;
  }
  return discordRequest(`https://discord.com/api/v10/guilds/${guildId}`, {
    headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
  });
}
function routeError(res, error) {
  const status = [400, 403, 404, 409].includes(error.status) ? error.status : 502;
  res.status(status).json({ error: status === 502 ? 'Discord could not complete this request.' : error.message });
}
function validChannelId(value) {
  return value == null || (typeof value === 'string' && /^\d{17,20}$/.test(value));
}

app.get('/api/v1/servers/:guildId/welcome', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    res.set('Cache-Control', 'no-store').json({ settings: welcomeGoodbyeStore.get(req.params.guildId) });
  } catch (error) { routeError(res, error); }
});
app.put('/api/v1/servers/:guildId/welcome', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    const body = req.body || {};
    const allowed = ['welcomeEnabled', 'goodbyeEnabled', 'welcomeChannelId', 'goodbyeChannelId', 'welcomeMessage', 'goodbyeMessage', 'welcomeEmbed'];
    if (Object.keys(body).some((key) => !allowed.includes(key))) return res.status(400).json({ error: 'Unknown welcome setting.' });
    for (const key of ['welcomeEnabled', 'goodbyeEnabled', 'welcomeEmbed']) {
      if (key in body && typeof body[key] !== 'boolean') return res.status(400).json({ error: key + ' must be a boolean.' });
    }
    for (const key of ['welcomeChannelId', 'goodbyeChannelId']) {
      if (key in body && !validChannelId(body[key])) return res.status(400).json({ error: key + ' must be a Discord channel ID or null.' });
    }
    for (const key of ['welcomeMessage', 'goodbyeMessage']) {
      if (key in body && (typeof body[key] !== 'string' || body[key].length > 1500)) return res.status(400).json({ error: key + ' must be text up to 1500 characters.' });
    }
    const settings = welcomeGoodbyeStore.save(req.params.guildId, body);
    res.set('Cache-Control', 'no-store').json({ settings });
  } catch (error) { routeError(res, error); }
});

app.get('/api/v1/servers/:guildId/logging', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    res.set('Cache-Control', 'no-store').json({
      channelId: loggingStore.getChannel(req.params.guildId),
      events: loggingStore.listEvents(req.params.guildId),
    });
  } catch (error) { routeError(res, error); }
});
app.put('/api/v1/servers/:guildId/logging', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    const body = req.body || {};
    if (Object.keys(body).some((key) => !['channelId', 'events'].includes(key))) return res.status(400).json({ error: 'Unknown logging setting.' });
    if ('channelId' in body && !validChannelId(body.channelId)) return res.status(400).json({ error: 'Invalid logging channel ID.' });
    if ('events' in body) {
      if (!body.events || typeof body.events !== 'object' || Array.isArray(body.events)) return res.status(400).json({ error: 'Events must be an object of event booleans.' });
      for (const [type, enabled] of Object.entries(body.events)) {
        if (!Object.hasOwn(LOG_EVENT_TYPES, type) || typeof enabled !== 'boolean') return res.status(400).json({ error: 'Invalid logging event setting.' });
      }
    }
    if ('channelId' in body) loggingStore.setChannel(req.params.guildId, body.channelId);
    if ('events' in body) {
      for (const [type, enabled] of Object.entries(body.events)) loggingStore.setEnabled(req.params.guildId, type, enabled);
    }
    res.set('Cache-Control', 'no-store').json({
      channelId: loggingStore.getChannel(req.params.guildId),
      events: loggingStore.listEvents(req.params.guildId),
    });
  } catch (error) { routeError(res, error); }
});

app.get('/api/v1/servers/:guildId/automod', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    const rules = await discordRequest(`https://discord.com/api/v10/guilds/${req.params.guildId}/auto-moderation/rules`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
    });
    res.set('Cache-Control', 'no-store').json({ rules });
  } catch (error) { routeError(res, error); }
});
app.post('/api/v1/servers/:guildId/automod', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    const { name, keyword } = req.body || {};
    if (typeof name !== 'string' || !name.trim() || name.length > 100 || typeof keyword !== 'string' || !keyword.trim() || keyword.length > 60) {
      return res.status(400).json({ error: 'Provide a rule name (up to 100 characters) and keyword (up to 60 characters).' });
    }
    const rule = await discordRequest(`https://discord.com/api/v10/guilds/${req.params.guildId}/auto-moderation/rules`, {
      method: 'POST',
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: name.trim(), event_type: 1, trigger_type: 1,
        trigger_metadata: { keyword_filter: [keyword.trim()] },
        actions: [{ type: 1, metadata: { custom_message: 'Your message was blocked by a server moderation rule.' } }],
        enabled: true, exempt_roles: [], exempt_channels: [],
      }),
    });
    res.status(201).json({ rule });
  } catch (error) { routeError(res, error); }
});
app.delete('/api/v1/servers/:guildId/automod/:ruleId', requireSession, async (req, res) => {
  try {
    await authorizeGuild(req, req.params.guildId);
    if (!/^\d{17,20}$/.test(req.params.ruleId)) return res.status(400).json({ error: 'Invalid AutoMod rule ID.' });
    await discordRequest(`https://discord.com/api/v10/guilds/${req.params.guildId}/auto-moderation/rules/${req.params.ruleId}`, {
      method: 'DELETE', headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
    });
    res.status(204).end();
  } catch (error) { routeError(res, error); }
});

app.get('/api/v1/servers/:guildId/moderation', requireSession, async (req, res) => {
  try {
    const guild = await authorizeGuild(req, req.params.guildId);
    res.set('Cache-Control', 'no-store').json({
      server: { id: guild.id, name: guild.name },
      available: ['ban', 'kick', 'timeout', 'warnings', 'purge', 'slowmode'],
      execution: 'Use Discord commands; dashboard moderation actions are not enabled until target and bot role-hierarchy checks are implemented.',
    });
  } catch (error) { routeError(res, error); }
});

app.get('/api/v1/status', requireSession, async (_req, res) => {
  try {
    const bot = await discordRequest('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
    });
    const gateway = runtimeStore.get();
    const lastSeen = gateway.last_seen_at ? Date.parse(gateway.last_seen_at) : 0;
    const gatewayStatus = gateway.status === 'connected' && Date.now() - lastSeen <= 90_000
      ? 'connected'
      : gateway.status === 'reconnecting' && Date.now() - lastSeen <= 90_000
        ? 'reconnecting'
        : 'disconnected';
    res.set('Cache-Control', 'no-store').json({
      api: 'online',
      bot: { id: bot.id, username: bot.username },
      gateway: { status: gatewayStatus, startedAt: gateway.started_at, lastSeenAt: gateway.last_seen_at },
    });
  } catch (error) {
    console.error('[KIRTI Dashboard] Bot status lookup failed:', error.message);
    res.status(502).json({ error: 'Unable to verify bot API status.' });
  }
});

app.post('/api/v1/logout', requireSession, (req, res) => {
  const origin = req.get('origin');
  const expectedOrigin = process.env.DASHBOARD_ORIGIN || `${req.protocol}://${req.get('host')}`;
  if (!origin || origin !== expectedOrigin) return res.status(403).json({ error: 'Invalid request origin.' });
  deleteSession.run(req.sessionHash);
  res.clearCookie('kirti_session', cookieOptions(0));
  res.status(204).end();
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));
app.use((error, _req, res, _next) => {
  console.error('[KIRTI Dashboard] Request failed:', error.message);
  res.status(500).json({ error: 'Internal dashboard error.' });
});

const port = Number(process.env.DASHBOARD_PORT || 3001);
app.listen(port, '127.0.0.1', () => console.info(`[KIRTI Dashboard] API listening on 127.0.0.1:${port}`));
