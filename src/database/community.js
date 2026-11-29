import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS community_settings (',
  'guild_id TEXT PRIMARY KEY, suggestion_channel_id TEXT, birthday_channel_id TEXT, starboard_channel_id TEXT,',
  "starboard_threshold INTEGER NOT NULL DEFAULT 3 CHECK(starboard_threshold BETWEEN 1 AND 20), starboard_emoji TEXT NOT NULL DEFAULT '⭐'",
  ');',
  'CREATE TABLE IF NOT EXISTS suggestions (',
  'id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, message_id TEXT,',
  'author_id TEXT NOT NULL, content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 1800),',
  "status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','failed')),",
  "created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
  'CREATE TABLE IF NOT EXISTS giveaways (',
  'id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL, message_id TEXT, prize TEXT NOT NULL, ends_at TEXT NOT NULL,',
  "status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','ending','ended','failed')) ,",
  'winner_id TEXT, winner_decided INTEGER NOT NULL DEFAULT 0 CHECK(winner_decided IN (0, 1))',
  ');',
  'CREATE TABLE IF NOT EXISTS giveaway_entries (',
  'giveaway_id INTEGER NOT NULL, member_id TEXT NOT NULL,',
  'PRIMARY KEY(giveaway_id, member_id)',
  ');',
  'CREATE TABLE IF NOT EXISTS birthdays (',
  'guild_id TEXT NOT NULL, member_id TEXT NOT NULL, month INTEGER NOT NULL CHECK(month BETWEEN 1 AND 12),',
  'day INTEGER NOT NULL CHECK(day BETWEEN 1 AND 31), last_announced_year INTEGER NOT NULL DEFAULT 0,',
  'PRIMARY KEY(guild_id, member_id)',
  ');',
  'CREATE TABLE IF NOT EXISTS starboard_posts (',
  'source_message_id TEXT PRIMARY KEY, guild_id TEXT NOT NULL, starboard_message_id TEXT NOT NULL',
  ');',
].join('\n'));

// Upgrade databases created before persistent giveaway winner selection.
const giveawayColumns = new Set(database.prepare('PRAGMA table_info(giveaways)').all().map((column) => column.name));
if (!giveawayColumns.has('winner_id')) database.exec('ALTER TABLE giveaways ADD COLUMN winner_id TEXT');
if (!giveawayColumns.has('winner_decided')) database.exec('ALTER TABLE giveaways ADD COLUMN winner_decided INTEGER NOT NULL DEFAULT 0 CHECK(winner_decided IN (0, 1))');

const getSettingsStmt = database.prepare('SELECT * FROM community_settings WHERE guild_id = ?');
const saveSettingsStmt = database.prepare([
  'INSERT INTO community_settings (guild_id, suggestion_channel_id, birthday_channel_id, starboard_channel_id, starboard_threshold, starboard_emoji)',
  'VALUES (@guildId, @suggestionChannelId, @birthdayChannelId, @starboardChannelId, @starboardThreshold, @starboardEmoji)',
  'ON CONFLICT(guild_id) DO UPDATE SET suggestion_channel_id=excluded.suggestion_channel_id, birthday_channel_id=excluded.birthday_channel_id,',
  'starboard_channel_id=excluded.starboard_channel_id, starboard_threshold=excluded.starboard_threshold, starboard_emoji=excluded.starboard_emoji',
].join('\n'));
const createSuggestionStmt = database.prepare('INSERT INTO suggestions (guild_id, channel_id, author_id, content) VALUES (?, ?, ?, ?)');
const updateSuggestionMessageStmt = database.prepare('UPDATE suggestions SET message_id = ? WHERE id = ?');
const getSuggestionStmt = database.prepare('SELECT * FROM suggestions WHERE id = ?');
const updateSuggestionStatusStmt = database.prepare("UPDATE suggestions SET status = ? WHERE id = ? AND status = 'pending'");
const createGiveawayStmt = database.prepare('INSERT INTO giveaways (guild_id, channel_id, prize, ends_at) VALUES (?, ?, ?, ?)');
const updateGiveawayMessageStmt = database.prepare('UPDATE giveaways SET message_id = ? WHERE id = ?');
const getGiveawayStmt = database.prepare('SELECT * FROM giveaways WHERE id = ?');
const addGiveawayEntryStmt = database.prepare('INSERT OR IGNORE INTO giveaway_entries (giveaway_id, member_id) VALUES (?, ?)');
const countGiveawayEntriesStmt = database.prepare('SELECT COUNT(*) AS count FROM giveaway_entries WHERE giveaway_id = ?');
const listGiveawayEntriesStmt = database.prepare('SELECT member_id FROM giveaway_entries WHERE giveaway_id = ? ORDER BY member_id');
const dueGiveawaysStmt = database.prepare("SELECT * FROM giveaways WHERE status = 'pending' AND ends_at <= ? ORDER BY ends_at LIMIT 25");
const claimGiveawayStmt = database.prepare("UPDATE giveaways SET status = 'ending' WHERE id = ? AND status = 'pending'");
const saveGiveawayWinnerStmt = database.prepare("UPDATE giveaways SET winner_id = ?, winner_decided = 1 WHERE id = ? AND status = 'ending' AND winner_decided = 0");
const recoverEndingGiveawaysStmt = database.prepare("UPDATE giveaways SET status = 'pending' WHERE status = 'ending'");
const finishGiveawayStmt = database.prepare("UPDATE giveaways SET status = 'ended' WHERE id = ? AND status = 'ending'");
const createBirthdayStmt = database.prepare('INSERT INTO birthdays (guild_id, member_id, month, day, last_announced_year) VALUES (?, ?, ?, ?, 0) ON CONFLICT(guild_id, member_id) DO UPDATE SET month=excluded.month, day=excluded.day, last_announced_year=0');
const listBirthdaysStmt = database.prepare('SELECT member_id, month, day FROM birthdays WHERE guild_id = ? ORDER BY month, day');
const todayBirthdaysStmt = database.prepare('SELECT member_id FROM birthdays WHERE guild_id = ? AND month = ? AND day = ? AND last_announced_year < ?');
const claimBirthdayStmt = database.prepare('UPDATE birthdays SET last_announced_year = ? WHERE guild_id = ? AND member_id = ? AND last_announced_year < ?');
const releaseBirthdayClaimStmt = database.prepare('UPDATE birthdays SET last_announced_year = 0 WHERE guild_id = ? AND member_id = ? AND last_announced_year = ?');
const getStarboardPostStmt = database.prepare('SELECT starboard_message_id FROM starboard_posts WHERE source_message_id = ?');
const saveStarboardPostStmt = database.prepare('INSERT OR IGNORE INTO starboard_posts (source_message_id, guild_id, starboard_message_id) VALUES (?, ?, ?)');

function normalizeSettings(guildId, row) {
  return row ? {
    guildId, suggestionChannelId: row.suggestion_channel_id, birthdayChannelId: row.birthday_channel_id,
    starboardChannelId: row.starboard_channel_id, starboardThreshold: row.starboard_threshold, starboardEmoji: row.starboard_emoji,
  } : { guildId, suggestionChannelId: null, birthdayChannelId: null, starboardChannelId: null, starboardThreshold: 3, starboardEmoji: '⭐' };
}
const validId = (value) => value == null || /^\d{17,20}$/.test(value);

export const communityStore = Object.freeze({
  getSettings(guildId) { return normalizeSettings(guildId, getSettingsStmt.get(guildId)); },
  saveSettings(guildId, patch) {
    const next = { ...this.getSettings(guildId), ...patch };
    for (const key of ['suggestionChannelId', 'birthdayChannelId', 'starboardChannelId']) if (!validId(next[key])) throw new TypeError('Invalid channel ID.');
    if (!Number.isInteger(next.starboardThreshold) || next.starboardThreshold < 1 || next.starboardThreshold > 20) throw new RangeError('Starboard threshold must be 1–20.');
    if (typeof next.starboardEmoji !== 'string' || !next.starboardEmoji.trim() || next.starboardEmoji.length > 32) throw new TypeError('Starboard emoji is invalid.');
    saveSettingsStmt.run({
      guildId, suggestionChannelId: next.suggestionChannelId, birthdayChannelId: next.birthdayChannelId,
      starboardChannelId: next.starboardChannelId, starboardThreshold: next.starboardThreshold, starboardEmoji: next.starboardEmoji,
    });
    return this.getSettings(guildId);
  },
  createSuggestion(guildId, channelId, authorId, content) {
    return Number(createSuggestionStmt.run(guildId, channelId, authorId, content).lastInsertRowid);
  },
  setSuggestionMessage(id, messageId) { updateSuggestionMessageStmt.run(messageId, id); },
  getSuggestion(id) { return getSuggestionStmt.get(id) ?? null; },
  setSuggestionStatus(id, status) {
    if (!['approved', 'rejected', 'failed'].includes(status)) throw new TypeError('Invalid suggestion status.');
    return updateSuggestionStatusStmt.run(status, id).changes > 0;
  },
  createGiveaway(guildId, channelId, prize, endsAt) {
    return Number(createGiveawayStmt.run(guildId, channelId, prize, endsAt).lastInsertRowid);
  },
  setGiveawayMessage(id, messageId) { updateGiveawayMessageStmt.run(messageId, id); },
  getGiveaway(id) { return getGiveawayStmt.get(id) ?? null; },
  enterGiveaway(id, memberId) {
    const giveaway = this.getGiveaway(id);
    if (!giveaway || giveaway.status !== 'pending' || Date.parse(giveaway.ends_at) <= Date.now()) return false;
    return addGiveawayEntryStmt.run(id, memberId).changes > 0;
  },
  countGiveawayEntries(id) { return Number(countGiveawayEntriesStmt.get(id)?.count ?? 0); },
  getGiveawayEntries(id) { return listGiveawayEntriesStmt.all(id).map((row) => row.member_id); },
  getDueGiveaways(now = new Date().toISOString()) { return dueGiveawaysStmt.all(now); },
  claimGiveaway(id) { return claimGiveawayStmt.run(id).changes > 0; },
  saveGiveawayWinner(id, winnerId) { return saveGiveawayWinnerStmt.run(winnerId, id).changes > 0; },
  recoverEndingGiveaways() { return recoverEndingGiveawaysStmt.run().changes; },
  finishGiveaway(id) { return finishGiveawayStmt.run(id).changes > 0; },
  setBirthday(guildId, memberId, month, day) {
    const date = new Date(Date.UTC(2000, month - 1, day));
    if (!Number.isInteger(month) || !Number.isInteger(day) || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) throw new TypeError('Use a valid MM-DD date.');
    createBirthdayStmt.run(guildId, memberId, month, day);
  },
  listBirthdays(guildId) { return listBirthdaysStmt.all(guildId); },
  birthdaysToday(guildId, month, day, year) { return todayBirthdaysStmt.all(guildId, month, day, year).map((row) => row.member_id); },
  claimBirthday(guildId, memberId, year) { return claimBirthdayStmt.run(year, guildId, memberId, year).changes > 0; },
  releaseBirthdayClaim(guildId, memberId, year) { return releaseBirthdayClaimStmt.run(guildId, memberId, year).changes > 0; },
  getStarboardPost(messageId) { return getStarboardPostStmt.get(messageId)?.starboard_message_id ?? null; },
  saveStarboardPost(sourceMessageId, guildId, starboardMessageId) { saveStarboardPostStmt.run(sourceMessageId, guildId, starboardMessageId); },
});
