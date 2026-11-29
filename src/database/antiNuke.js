import { database } from './index.js';

database.exec(`
  CREATE TABLE IF NOT EXISTS anti_nuke_settings (
    guild_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),
    threshold INTEGER NOT NULL DEFAULT 3 CHECK(threshold BETWEEN 2 AND 10),
    window_seconds INTEGER NOT NULL DEFAULT 20 CHECK(window_seconds BETWEEN 5 AND 120),
    timeout_minutes INTEGER NOT NULL DEFAULT 10 CHECK(timeout_minutes BETWEEN 0 AND 60),
    alert_channel_id TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE TABLE IF NOT EXISTS anti_nuke_trusted (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    added_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY(guild_id, user_id)
  );
`);

const getStmt = database.prepare('SELECT * FROM anti_nuke_settings WHERE guild_id = ?');
const saveStmt = database.prepare(`
  INSERT INTO anti_nuke_settings (guild_id, enabled, threshold, window_seconds, timeout_minutes, alert_channel_id)
  VALUES (@guildId, @enabled, @threshold, @windowSeconds, @timeoutMinutes, @alertChannelId)
  ON CONFLICT(guild_id) DO UPDATE SET enabled=excluded.enabled, threshold=excluded.threshold,
    window_seconds=excluded.window_seconds, timeout_minutes=excluded.timeout_minutes,
    alert_channel_id=excluded.alert_channel_id, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
`);
const addTrustedStmt = database.prepare('INSERT OR IGNORE INTO anti_nuke_trusted (guild_id, user_id, added_by) VALUES (?, ?, ?)');
const removeTrustedStmt = database.prepare('DELETE FROM anti_nuke_trusted WHERE guild_id = ? AND user_id = ?');
const listTrustedStmt = database.prepare('SELECT user_id FROM anti_nuke_trusted WHERE guild_id = ? ORDER BY created_at');

function defaults(guildId) {
  return { guildId, enabled: false, threshold: 3, windowSeconds: 20, timeoutMinutes: 10, alertChannelId: null };
}
function mapRow(row, guildId) {
  return row ? {
    guildId: row.guild_id, enabled: row.enabled === 1, threshold: row.threshold,
    windowSeconds: row.window_seconds, timeoutMinutes: row.timeout_minutes,
    alertChannelId: row.alert_channel_id,
  } : defaults(guildId);
}
export const antiNukeStore = Object.freeze({
  get(guildId) { return mapRow(getStmt.get(guildId), guildId); },
  save(guildId, patch) {
    const next = { ...this.get(guildId), ...patch, guildId };
    if (typeof next.enabled !== 'boolean') throw new TypeError('enabled must be boolean.');
    if (!Number.isInteger(next.threshold) || next.threshold < 2 || next.threshold > 10) throw new RangeError('Anti-Nuke threshold must be 2–10 actions.');
    if (!Number.isInteger(next.windowSeconds) || next.windowSeconds < 5 || next.windowSeconds > 120) throw new RangeError('Anti-Nuke window must be 5–120 seconds.');
    if (!Number.isInteger(next.timeoutMinutes) || next.timeoutMinutes < 0 || next.timeoutMinutes > 60) throw new RangeError('Timeout must be 0–60 minutes.');
    if (next.alertChannelId != null && !/^\d{17,20}$/.test(next.alertChannelId)) throw new TypeError('Invalid alert channel ID.');
    saveStmt.run({ ...next, enabled: Number(next.enabled) });
    return this.get(guildId);
  },
  addTrusted(guildId, userId, addedBy) {
    if (!/^\d{17,20}$/.test(userId) || !/^\d{17,20}$/.test(addedBy)) throw new TypeError('Valid Discord user IDs are required.');
    addTrustedStmt.run(guildId, userId, addedBy);
    return true;
  },
  removeTrusted(guildId, userId) { return removeTrustedStmt.run(guildId, userId).changes > 0; },
  isTrusted(guildId, userId) { return listTrustedStmt.all(guildId).some((row) => row.user_id === userId); },
  listTrusted(guildId) { return listTrustedStmt.all(guildId).map((row) => row.user_id); },
});
