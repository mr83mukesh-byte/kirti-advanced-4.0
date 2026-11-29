import { database } from './index.js';

database.exec(`
  CREATE TABLE IF NOT EXISTS welcome_goodbye_settings (
    guild_id TEXT PRIMARY KEY,
    welcome_enabled INTEGER NOT NULL DEFAULT 0 CHECK(welcome_enabled IN (0, 1)),
    goodbye_enabled INTEGER NOT NULL DEFAULT 0 CHECK(goodbye_enabled IN (0, 1)),
    welcome_channel_id TEXT,
    goodbye_channel_id TEXT,
    welcome_message TEXT,
    goodbye_message TEXT,
    welcome_embed INTEGER NOT NULL DEFAULT 0 CHECK(welcome_embed IN (0, 1)),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
`);

const defaults = Object.freeze({
  welcomeEnabled: false,
  goodbyeEnabled: false,
  welcomeChannelId: null,
  goodbyeChannelId: null,
  welcomeMessage: 'Welcome {user} to {server}! You are member #{membercount}.',
  goodbyeMessage: '{username} has left {server}.',
  welcomeEmbed: false,
});

const getSetting = database.prepare('SELECT * FROM welcome_goodbye_settings WHERE guild_id = ?');
const upsertSetting = database.prepare(`
  INSERT INTO welcome_goodbye_settings (
    guild_id, welcome_enabled, goodbye_enabled, welcome_channel_id, goodbye_channel_id,
    welcome_message, goodbye_message, welcome_embed, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ON CONFLICT(guild_id) DO UPDATE SET
    welcome_enabled = excluded.welcome_enabled,
    goodbye_enabled = excluded.goodbye_enabled,
    welcome_channel_id = excluded.welcome_channel_id,
    goodbye_channel_id = excluded.goodbye_channel_id,
    welcome_message = excluded.welcome_message,
    goodbye_message = excluded.goodbye_message,
    welcome_embed = excluded.welcome_embed,
    updated_at = excluded.updated_at
`);

function normalize(row) {
  if (!row) return { ...defaults };
  return {
    welcomeEnabled: row.welcome_enabled === 1,
    goodbyeEnabled: row.goodbye_enabled === 1,
    welcomeChannelId: row.welcome_channel_id,
    goodbyeChannelId: row.goodbye_channel_id,
    welcomeMessage: row.welcome_message || defaults.welcomeMessage,
    goodbyeMessage: row.goodbye_message || defaults.goodbyeMessage,
    welcomeEmbed: row.welcome_embed === 1,
  };
}

export const welcomeGoodbyeStore = Object.freeze({
  get(guildId) { return normalize(getSetting.get(guildId)); },
  save(guildId, settings) {
    const current = normalize(getSetting.get(guildId));
    const next = { ...current, ...settings };
    upsertSetting.run(
      guildId,
      next.welcomeEnabled ? 1 : 0,
      next.goodbyeEnabled ? 1 : 0,
      next.welcomeChannelId,
      next.goodbyeChannelId,
      next.welcomeMessage,
      next.goodbyeMessage,
      next.welcomeEmbed ? 1 : 0,
    );
    return next;
  },
});
