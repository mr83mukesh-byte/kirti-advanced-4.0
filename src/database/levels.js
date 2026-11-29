import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS level_settings (',
  'guild_id TEXT PRIMARY KEY, xp_rate INTEGER NOT NULL DEFAULT 1 CHECK(xp_rate BETWEEN 1 AND 5),',
  'cooldown_seconds INTEGER NOT NULL DEFAULT 60 CHECK(cooldown_seconds BETWEEN 30 AND 300), level_up_channel_id TEXT,',
  ');',
  'CREATE TABLE IF NOT EXISTS member_xp (',
  'guild_id TEXT NOT NULL, member_id TEXT NOT NULL, xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),',
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), PRIMARY KEY(guild_id, member_id)",
  ');',
  'CREATE TABLE IF NOT EXISTS level_rewards (',
  'guild_id TEXT NOT NULL, level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 500), role_id TEXT NOT NULL,',
  'PRIMARY KEY(guild_id, level)',
  ');',
  'CREATE INDEX IF NOT EXISTS member_xp_leaderboard ON member_xp(guild_id, xp DESC);',
].join('\n'));

const getSettingsStmt = database.prepare('SELECT * FROM level_settings WHERE guild_id = ?');
const saveSettingsStmt = database.prepare([
  'INSERT INTO level_settings (guild_id, xp_rate, cooldown_seconds, level_up_channel_id)',
  'VALUES (@guildId, @xpRate, @cooldownSeconds, @levelUpChannelId)',
  'ON CONFLICT(guild_id) DO UPDATE SET xp_rate=excluded.xp_rate, cooldown_seconds=excluded.cooldown_seconds, level_up_channel_id=excluded.level_up_channel_id',
].join('\n'));
const addXpStmt = database.prepare([
  "INSERT INTO member_xp (guild_id, member_id, xp) VALUES (?, ?, ?)",
  'ON CONFLICT(guild_id, member_id) DO UPDATE SET xp=member_xp.xp + excluded.xp, updated_at=strftime(\\'%Y-%m-%dT%H:%M:%fZ\\', \\'now\\')',
].join('\n'));
const getProfileStmt = database.prepare('SELECT xp FROM member_xp WHERE guild_id = ? AND member_id = ?');
const leaderboardStmt = database.prepare('SELECT member_id, xp FROM member_xp WHERE guild_id = ? ORDER BY xp DESC, member_id ASC LIMIT 10');
const setRewardStmt = database.prepare('INSERT INTO level_rewards (guild_id, level, role_id) VALUES (?, ?, ?) ON CONFLICT(guild_id, level) DO UPDATE SET role_id=excluded.role_id');
const removeRewardStmt = database.prepare('DELETE FROM level_rewards WHERE guild_id = ? AND level = ?');
const listRewardsStmt = database.prepare('SELECT level, role_id FROM level_rewards WHERE guild_id = ? ORDER BY level');

function settings(guildId, row) {
  return row ? { guildId, xpRate: row.xp_rate, cooldownSeconds: row.cooldown_seconds, levelUpChannelId: row.level_up_channel_id }
    : { guildId, xpRate: 1, cooldownSeconds: 60, levelUpChannelId: null };
}

export const levelStore = Object.freeze({
  getSettings(guildId) { return settings(guildId, getSettingsStmt.get(guildId)); },
  saveSettings(guildId, patch) {
    const next = { ...this.getSettings(guildId), ...patch };
    if (!Number.isInteger(next.xpRate) || next.xpRate < 1 || next.xpRate > 5) throw new RangeError('XP rate must be 1–5.');
    if (!Number.isInteger(next.cooldownSeconds) || next.cooldownSeconds < 30 || next.cooldownSeconds > 300) throw new RangeError('XP cooldown must be 30–300 seconds.');
    if (next.levelUpChannelId != null && !/^\d{17,20}$/.test(next.levelUpChannelId)) throw new TypeError('Invalid level-up channel ID.');
    saveSettingsStmt.run(next);
    return this.getSettings(guildId);
  },
  addXp(guildId, memberId, amount) {
    if (!Number.isInteger(amount) || amount < 1 || amount > 100) throw new RangeError('XP amount must be 1–100.');
    addXpStmt.run(guildId, memberId, amount);
    return Number(getProfileStmt.get(guildId, memberId)?.xp ?? 0);
  },
  getXp(guildId, memberId) { return Number(getProfileStmt.get(guildId, memberId)?.xp ?? 0); },
  leaderboard(guildId) { return leaderboardStmt.all(guildId); },
  setReward(guildId, level, roleId) {
    if (!Number.isInteger(level) || level < 1 || level > 500 || !/^\d{17,20}$/.test(roleId)) throw new TypeError('Reward level or role ID is invalid.');
    setRewardStmt.run(guildId, level, roleId);
  },
  removeReward(guildId, level) { return removeRewardStmt.run(guildId, level).changes > 0; },
  listRewards(guildId) { return listRewardsStmt.all(guildId); },
});
