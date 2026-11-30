import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS server_settings (',
  "guild_id TEXT PRIMARY KEY, prefix TEXT NOT NULL DEFAULT '+', autorole_id TEXT,",
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
  'CREATE TABLE IF NOT EXISTS custom_commands (',
  'guild_id TEXT NOT NULL, name TEXT NOT NULL, response TEXT NOT NULL CHECK(length(response) BETWEEN 1 AND 1800),',
  'PRIMARY KEY(guild_id, name)',
  ');',
  'CREATE TABLE IF NOT EXISTS reaction_roles (',
  'custom_id TEXT PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, message_id TEXT NOT NULL, role_id TEXT NOT NULL, label TEXT NOT NULL',
  ');',
  'CREATE TABLE IF NOT EXISTS scheduled_announcements (',
  'id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, content TEXT NOT NULL, send_at TEXT NOT NULL,',
  "status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sent','failed')),",
  "created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
  'CREATE INDEX IF NOT EXISTS scheduled_announcements_due ON scheduled_announcements(status, send_at);',
].join('\n'));

const getSettingsStmt = database.prepare('SELECT * FROM server_settings WHERE guild_id = ?');
const saveSettingsStmt = database.prepare([
  'INSERT INTO server_settings (guild_id, prefix, autorole_id, updated_at)',
  "VALUES (@guildId, @prefix, @autoroleId, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  'ON CONFLICT(guild_id) DO UPDATE SET prefix=excluded.prefix, autorole_id=excluded.autorole_id, updated_at=excluded.updated_at',
].join('\n'));
const saveCustomStmt = database.prepare('INSERT INTO custom_commands (guild_id, name, response) VALUES (?, ?, ?) ON CONFLICT(guild_id, name) DO UPDATE SET response=excluded.response');
const getCustomStmt = database.prepare('SELECT response FROM custom_commands WHERE guild_id = ? AND name = ?');
const listCustomStmt = database.prepare('SELECT name, response FROM custom_commands WHERE guild_id = ? ORDER BY name');
const deleteCustomStmt = database.prepare('DELETE FROM custom_commands WHERE guild_id = ? AND name = ?');
const addReactionRoleStmt = database.prepare('INSERT INTO reaction_roles (custom_id, guild_id, channel_id, message_id, role_id, label) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(custom_id) DO UPDATE SET guild_id=excluded.guild_id, channel_id=excluded.channel_id, message_id=excluded.message_id, role_id=excluded.role_id, label=excluded.label');
const getReactionRoleStmt = database.prepare('SELECT * FROM reaction_roles WHERE custom_id = ?');
const createAnnouncementStmt = database.prepare('INSERT INTO scheduled_announcements (guild_id, channel_id, content, send_at) VALUES (?, ?, ?, ?)');
const dueAnnouncementsStmt = database.prepare("SELECT * FROM scheduled_announcements WHERE status = 'pending' AND send_at <= ? ORDER BY send_at LIMIT 25");
const updateAnnouncementStmt = database.prepare("UPDATE scheduled_announcements SET status = ? WHERE id = ? AND status = 'pending'");

const isSnowflake = (value) => value == null || /^\d{17,20}$/.test(value);
const BUILT_IN_COMMANDS = new Set(['anti-nuke', 'automod', 'avatar', 'ban', 'birthday', 'botinfo', 'embed', 'fun', 'giveaway', 'help', 'invite', 'kick', 'level', 'logging', 'ping', 'poll', 'profile', 'purge', 'role', 'say', 'security', 'server', 'serverinfo', 'slowmode', 'starboard', 'suggestion', 'ticket', 'timeout', 'unban', 'untimeout', 'uptime', 'userid', 'userinfo', 'warn', 'warnings', 'warnremove', 'welcome', 'created', 'joined', 'roles', 'permissions', 'membercount', 'servericon', 'serverbanner', 'channelinfo', 'roleinfo', 'boosts', 'uptimeseconds', 'latency', 'choose', 'coinflip', 'dice']);

function normalizeSettings(guildId, row) {
  return row ? { guildId, prefix: row.prefix, autoroleId: row.autorole_id } : { guildId, prefix: '+', autoroleId: null };
}

export const serverFeatureStore = Object.freeze({
  getSettings(guildId) { return normalizeSettings(guildId, getSettingsStmt.get(guildId)); },
  saveSettings(guildId, patch) {
    const next = { ...this.getSettings(guildId), ...patch };
    if (typeof next.prefix !== 'string' || next.prefix.length < 1 || next.prefix.length > 3 || /\s/.test(next.prefix)) throw new TypeError('Prefix must be 1–3 non-space characters.');
    if (!isSnowflake(next.autoroleId)) throw new TypeError('Invalid autorole ID.');
    saveSettingsStmt.run({ guildId, prefix: next.prefix, autoroleId: next.autoroleId });
    return this.getSettings(guildId);
  },
  saveCustom(guildId, name, response) {
    if (typeof name !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(name)) throw new TypeError('Custom command names must use 1–32 lowercase letters, numbers, _ or -.');
    if (BUILT_IN_COMMANDS.has(name) || name.startsWith('am-') || name.startsWith('eco-') || name.startsWith('ai-')) throw new TypeError('That name is reserved for a built-in KIRTI command.');
    if (typeof response !== 'string' || !response.trim() || response.length > 1800) throw new TypeError('Custom command response must be 1–1800 characters.');
    saveCustomStmt.run(guildId, name, response.trim());
  },
  getCustom(guildId, name) { return getCustomStmt.get(guildId, name)?.response ?? null; },
  listCustom(guildId) { return listCustomStmt.all(guildId); },
  removeCustom(guildId, name) { return deleteCustomStmt.run(guildId, name).changes > 0; },
  saveReactionRole({ customId, guildId, channelId, messageId, roleId, label }) {
    if (![guildId, channelId, messageId, roleId].every((id) => /^\d{17,20}$/.test(id))) throw new TypeError('Invalid Discord ID.');
    if (typeof label !== 'string' || !label.trim() || label.length > 80) throw new TypeError('Button label must be 1–80 characters.');
    addReactionRoleStmt.run(customId, guildId, channelId, messageId, roleId, label.trim());
  },
  getReactionRole(customId) { return getReactionRoleStmt.get(customId) ?? null; },
  scheduleAnnouncement({ guildId, channelId, content, sendAt }) {
    if (!isSnowflake(guildId) || !isSnowflake(channelId)) throw new TypeError('Invalid Discord ID.');
    if (typeof content !== 'string' || !content.trim() || content.length > 1900) throw new TypeError('Announcement must be 1–1900 characters.');
    const timestamp = Date.parse(sendAt);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) throw new TypeError('Scheduled time must be a valid future date.');
    return Number(createAnnouncementStmt.run(guildId, channelId, content.trim(), new Date(timestamp).toISOString()).lastInsertRowid);
  },
  getDueAnnouncements(now = new Date().toISOString()) { return dueAnnouncementsStmt.all(now); },
  finishAnnouncement(id, status) {
    if (!['sent', 'failed'].includes(status)) throw new TypeError('Invalid announcement status.');
    return updateAnnouncementStmt.run(status, id).changes > 0;
  },
});
