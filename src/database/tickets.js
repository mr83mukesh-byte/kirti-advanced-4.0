import { database } from './index.js';

database.exec([
  'CREATE TABLE IF NOT EXISTS ticket_settings (',
  'guild_id TEXT PRIMARY KEY, category_id TEXT, staff_role_id TEXT, panel_channel_id TEXT, transcript_channel_id TEXT,',
  "updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  ');',
  'CREATE TABLE IF NOT EXISTS tickets (',
  'id INTEGER PRIMARY KEY AUTOINCREMENT, guild_id TEXT NOT NULL, channel_id TEXT NOT NULL UNIQUE,',
  "opener_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open', 'closed')),",
  "created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), closed_at TEXT",
  ');',
  'CREATE INDEX IF NOT EXISTS tickets_guild_status ON tickets(guild_id, status);',
  'CREATE INDEX IF NOT EXISTS tickets_opener_status ON tickets(guild_id, opener_id, status);',
].join('\n'));

const getSettingsStmt = database.prepare('SELECT * FROM ticket_settings WHERE guild_id = ?');
const saveSettingsStmt = database.prepare([
  'INSERT INTO ticket_settings (guild_id, category_id, staff_role_id, panel_channel_id, transcript_channel_id, updated_at)',
  "VALUES (@guildId, @categoryId, @staffRoleId, @panelChannelId, @transcriptChannelId, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))",
  'ON CONFLICT(guild_id) DO UPDATE SET category_id=excluded.category_id, staff_role_id=excluded.staff_role_id,',
  'panel_channel_id=excluded.panel_channel_id, transcript_channel_id=excluded.transcript_channel_id, updated_at=excluded.updated_at',
].join('\n'));
const createTicketStmt = database.prepare('INSERT INTO tickets (guild_id, channel_id, opener_id) VALUES (?, ?, ?)');
const getTicketStmt = database.prepare('SELECT * FROM tickets WHERE channel_id = ?');
const findOpenStmt = database.prepare("SELECT * FROM tickets WHERE guild_id = ? AND opener_id = ? AND status = 'open' LIMIT 1");
const listOpenStmt = database.prepare("SELECT * FROM tickets WHERE guild_id = ? AND status = 'open' ORDER BY id DESC LIMIT 50");
const closeTicketStmt = database.prepare("UPDATE tickets SET status = 'closed', closed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE channel_id = ? AND status = 'open'");

function normalizeSettings(guildId, row) {
  return row ? {
    guildId, categoryId: row.category_id, staffRoleId: row.staff_role_id,
    panelChannelId: row.panel_channel_id, transcriptChannelId: row.transcript_channel_id,
  } : { guildId, categoryId: null, staffRoleId: null, panelChannelId: null, transcriptChannelId: null };
}

const snowflake = (value) => value == null || /^\d{17,20}$/.test(value);

export const ticketStore = Object.freeze({
  getSettings(guildId) { return normalizeSettings(guildId, getSettingsStmt.get(guildId)); },
  saveSettings(guildId, patch) {
    const next = { ...this.getSettings(guildId), ...patch };
    for (const key of ['categoryId', 'staffRoleId', 'panelChannelId', 'transcriptChannelId']) {
      if (!snowflake(next[key])) throw new TypeError('Invalid Discord ID for ' + key + '.');
    }
    if (next.staffRoleId === guildId) {
      throw new TypeError('The @everyone role cannot be used as ticket staff; that would make private tickets visible to everyone.');
    }
    saveSettingsStmt.run({
      guildId, categoryId: next.categoryId, staffRoleId: next.staffRoleId,
      panelChannelId: next.panelChannelId, transcriptChannelId: next.transcriptChannelId,
    });
    return this.getSettings(guildId);
  },
  create({ guildId, channelId, openerId }) {
    const result = createTicketStmt.run(guildId, channelId, openerId);
    return Number(result.lastInsertRowid);
  },
  getByChannel(channelId) { return getTicketStmt.get(channelId) ?? null; },
  findOpenForMember(guildId, openerId) { return findOpenStmt.get(guildId, openerId) ?? null; },
  listOpen(guildId) { return listOpenStmt.all(guildId); },
  close(channelId) { return closeTicketStmt.run(channelId).changes > 0; },
});
