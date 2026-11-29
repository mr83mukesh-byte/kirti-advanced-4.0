import { database } from '../database/index.js';

export const LOG_EVENT_TYPES = Object.freeze({
  moderation_action: 'Moderation actions',
  member_join: 'Member joins',
  member_leave: 'Member leaves',
  message_delete: 'Message deletes (metadata only)',
  message_delete_bulk: 'Bulk message deletes (metadata only)',
  message_edit: 'Message edits (metadata only)',
  role_create: 'Role created',
  role_update: 'Role updated',
  role_delete: 'Role deleted',
  member_role_add: 'Role added to member',
  member_role_remove: 'Role removed from member',
  channel_create: 'Channel created',
  channel_update: 'Channel updated',
  channel_delete: 'Channel deleted',
  ban: 'Member banned',
  unban: 'Member unbanned',
  voice_join: 'Voice channel joins',
  voice_leave: 'Voice channel leaves',
  voice_move: 'Voice channel moves',
  guild_update: 'Server settings updated',
});

const validTypes = new Set(Object.keys(LOG_EVENT_TYPES));

database.exec(`
  CREATE TABLE IF NOT EXISTS logging_settings (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE TABLE IF NOT EXISTS logging_event_settings (
    guild_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    enabled INTEGER NOT NULL CHECK(enabled IN (0, 1)),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (guild_id, event_type)
  );
`);

const getChannel = database.prepare('SELECT channel_id FROM logging_settings WHERE guild_id = ?');
const setChannel = database.prepare(`
  INSERT INTO logging_settings (guild_id, channel_id, updated_at)
  VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ON CONFLICT(guild_id) DO UPDATE SET channel_id = excluded.channel_id, updated_at = excluded.updated_at
`);
const removeChannel = database.prepare('DELETE FROM logging_settings WHERE guild_id = ?');
const getEvents = database.prepare('SELECT event_type, enabled FROM logging_event_settings WHERE guild_id = ?');
const getEvent = database.prepare('SELECT enabled FROM logging_event_settings WHERE guild_id = ? AND event_type = ?');
const setEvent = database.prepare(`
  INSERT INTO logging_event_settings (guild_id, event_type, enabled, updated_at)
  VALUES (?, ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  ON CONFLICT(guild_id, event_type) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at
`);

export const loggingStore = Object.freeze({
  getChannel(guildId) { return getChannel.get(guildId)?.channel_id ?? null; },
  setChannel(guildId, channelId) {
    if (channelId == null) removeChannel.run(guildId);
    else setChannel.run(guildId, channelId);
    return channelId;
  },
  listEvents(guildId) {
    const overrides = new Map(getEvents.all(guildId).map((row) => [row.event_type, row.enabled === 1]));
    return Object.entries(LOG_EVENT_TYPES).map(([type, label]) => ({ type, label, enabled: overrides.get(type) ?? true }));
  },
  isEnabled(guildId, eventType) {
    if (!validTypes.has(eventType)) return false;
    const row = getEvent.get(guildId, eventType);
    return row ? row.enabled === 1 : true;
  },
  setEnabled(guildId, eventType, enabled) {
    if (!validTypes.has(eventType)) throw new TypeError('Unknown logging event type.');
    setEvent.run(guildId, eventType, enabled ? 1 : 0);
    return enabled;
  },
});
