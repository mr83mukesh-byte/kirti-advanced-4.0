import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS security_settings (',
  'guild_id TEXT PRIMARY KEY,',
  'anti_spam INTEGER NOT NULL DEFAULT 0 CHECK(anti_spam IN (0,1)),',
  'anti_links INTEGER NOT NULL DEFAULT 0 CHECK(anti_links IN (0,1)),',
  'anti_invites INTEGER NOT NULL DEFAULT 0 CHECK(anti_invites IN (0,1)),',
  'min_account_age_days INTEGER NOT NULL DEFAULT 0 CHECK(min_account_age_days BETWEEN 0 AND 365),',
  'raid_join_threshold INTEGER NOT NULL DEFAULT 8 CHECK(raid_join_threshold BETWEEN 3 AND 50),',
  'raid_window_seconds INTEGER NOT NULL DEFAULT 15 CHECK(raid_window_seconds BETWEEN 5 AND 120),',
  'alert_channel_id TEXT,',
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
].join('\n'));

// Backward-compatible migrations for databases created by older KIRTI versions.
const securityColumns = new Set(database.prepare('PRAGMA table_info(security_settings)').all().map((column) => column.name));
if (!securityColumns.has('raid_auto_quarantine')) database.exec('ALTER TABLE security_settings ADD COLUMN raid_auto_quarantine INTEGER NOT NULL DEFAULT 0 CHECK(raid_auto_quarantine IN (0,1))');
if (!securityColumns.has('quarantine_role_id')) database.exec('ALTER TABLE security_settings ADD COLUMN quarantine_role_id TEXT');

const getRow = database.prepare('SELECT * FROM security_settings WHERE guild_id = ?');
const upsert = database.prepare([
  'INSERT INTO security_settings (guild_id, anti_spam, anti_links, anti_invites, min_account_age_days, raid_join_threshold, raid_window_seconds, alert_channel_id, raid_auto_quarantine, quarantine_role_id, updated_at)',
  "VALUES (@guildId, @antiSpam, @antiLinks, @antiInvites, @minAccountAgeDays, @raidJoinThreshold, @raidWindowSeconds, @alertChannelId, @raidAutoQuarantine, @quarantineRoleId, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  'ON CONFLICT(guild_id) DO UPDATE SET',
  'anti_spam=excluded.anti_spam, anti_links=excluded.anti_links, anti_invites=excluded.anti_invites,',
  'min_account_age_days=excluded.min_account_age_days, raid_join_threshold=excluded.raid_join_threshold,',
  'raid_window_seconds=excluded.raid_window_seconds, alert_channel_id=excluded.alert_channel_id,',
  'raid_auto_quarantine=excluded.raid_auto_quarantine, quarantine_role_id=excluded.quarantine_role_id, updated_at=excluded.updated_at',
].join(String.fromCharCode(10)));

const defaults = (guildId) => ({
  guildId, antiSpam: false, antiLinks: false, antiInvites: false,
  minAccountAgeDays: 0, raidJoinThreshold: 8, raidWindowSeconds: 15, alertChannelId: null, raidAutoQuarantine: false, quarantineRoleId: null,
});

function fromRow(row, guildId) {
  if (!row) return defaults(guildId);
  return {
    guildId: row.guild_id, antiSpam: row.anti_spam === 1,
    antiLinks: row.anti_links === 1, antiInvites: row.anti_invites === 1,
    minAccountAgeDays: row.min_account_age_days,
    raidJoinThreshold: row.raid_join_threshold,
    raidWindowSeconds: row.raid_window_seconds, alertChannelId: row.alert_channel_id,
    raidAutoQuarantine: row.raid_auto_quarantine === 1, quarantineRoleId: row.quarantine_role_id,
  };
}

export const securityStore = Object.freeze({
  get(guildId) { return fromRow(getRow.get(guildId), guildId); },
  save(guildId, patch) {
    const next = { ...this.get(guildId), ...patch, guildId };
    if (!Number.isInteger(next.minAccountAgeDays) || next.minAccountAgeDays < 0 || next.minAccountAgeDays > 365) throw new RangeError('Account age must be 0–365 days.');
    if (!Number.isInteger(next.raidJoinThreshold) || next.raidJoinThreshold < 3 || next.raidJoinThreshold > 50) throw new RangeError('Raid threshold must be 3–50 joins.');
    if (!Number.isInteger(next.raidWindowSeconds) || next.raidWindowSeconds < 5 || next.raidWindowSeconds > 120) throw new RangeError('Raid window must be 5–120 seconds.');
    for (const key of ['antiSpam', 'antiLinks', 'antiInvites', 'raidAutoQuarantine']) if (typeof next[key] !== 'boolean') throw new TypeError(key + ' must be boolean.');
    if (next.alertChannelId != null && !/^\d{17,20}$/.test(next.alertChannelId)) throw new TypeError('Invalid alert channel ID.');
    if (next.quarantineRoleId != null && !/^\d{17,20}$/.test(next.quarantineRoleId)) throw new TypeError('Invalid quarantine role ID.');
    if (next.raidAutoQuarantine && !next.quarantineRoleId) throw new TypeError('Set a quarantine role before enabling automatic raid quarantine.');
    upsert.run({
      guildId, antiSpam: Number(next.antiSpam), antiLinks: Number(next.antiLinks),
      antiInvites: Number(next.antiInvites), minAccountAgeDays: next.minAccountAgeDays,
      raidJoinThreshold: next.raidJoinThreshold, raidWindowSeconds: next.raidWindowSeconds,
      alertChannelId: next.alertChannelId, raidAutoQuarantine: Number(next.raidAutoQuarantine),
      quarantineRoleId: next.quarantineRoleId,
    });
    return this.get(guildId);
  },
});

database.exec([
  'CREATE TABLE IF NOT EXISTS automod_profile_settings (',
  'guild_id TEXT NOT NULL, profile_key TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 0 CHECK(enabled IN (0,1)),',
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),",
  'PRIMARY KEY(guild_id, profile_key)',
  ');',
].join('\n'));
const getAutomodProfileStmt = database.prepare('SELECT enabled FROM automod_profile_settings WHERE guild_id = ? AND profile_key = ?');
const listEnabledAutomodProfilesStmt = database.prepare('SELECT profile_key FROM automod_profile_settings WHERE guild_id = ? AND enabled = 1');
const setAutomodProfileStmt = database.prepare("INSERT INTO automod_profile_settings (guild_id, profile_key, enabled) VALUES (?, ?, ?) ON CONFLICT(guild_id, profile_key) DO UPDATE SET enabled=excluded.enabled, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
export const automodProfileStore = Object.freeze({
  isEnabled(guildId, key) { return getAutomodProfileStmt.get(guildId, key)?.enabled === 1; },
  setEnabled(guildId, key, enabled) { if (typeof enabled !== 'boolean') throw new TypeError('enabled must be boolean'); setAutomodProfileStmt.run(guildId, key, Number(enabled)); return enabled; },
  listEnabled(guildId) { return listEnabledAutomodProfilesStmt.all(guildId).map((row) => row.profile_key); },
});
