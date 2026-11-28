import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const dataDirectory = path.resolve(process.env.KIRTI_DATA_DIR || 'data');
mkdirSync(dataDirectory, { recursive: true });

const database = new Database(path.join(dataDirectory, 'kirti.sqlite3'));
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');
database.exec(`
  CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    member_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    reason TEXT NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 1000),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );
  CREATE INDEX IF NOT EXISTS warnings_guild_member_created
    ON warnings (guild_id, member_id, created_at DESC);
`);

const insertWarning = database.prepare(
  'INSERT INTO warnings (guild_id, member_id, moderator_id, reason) VALUES (?, ?, ?, ?)',
);
const listWarnings = database.prepare(
  'SELECT id, moderator_id, reason, created_at FROM warnings WHERE guild_id = ? AND member_id = ? ORDER BY id DESC LIMIT 50',
);
const findWarning = database.prepare(
  'SELECT id, member_id, reason FROM warnings WHERE guild_id = ? AND id = ?',
);
const removeWarning = database.prepare(
  'DELETE FROM warnings WHERE guild_id = ? AND id = ?',
);

export const warningStore = Object.freeze({
  add({ guildId, memberId, moderatorId, reason }) {
    const result = insertWarning.run(guildId, memberId, moderatorId, reason);
    return { id: Number(result.lastInsertRowid) };
  },
  list(guildId, memberId) { return listWarnings.all(guildId, memberId); },
  find(guildId, warningId) { return findWarning.get(guildId, warningId); },
  remove(guildId, warningId) { return removeWarning.run(guildId, warningId).changes > 0; },
});
